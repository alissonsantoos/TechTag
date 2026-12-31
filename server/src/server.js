import {identifyInventoryImport} from './inventory-import.js';
import {installOperations} from './operations.js';
import {installNetworkInventory} from './network-inventory.js';
import {installCheckout,confirm} from './checkout.js';
import {installRecurringBilling,reconcileRecurring} from './recurring-billing.js';
import {billingMode,billingConfig,billingDocument} from './billing-policy.js';
import {installAcceptanceHistory} from './acceptance-history.js';
import { installPlatform } from './platform.js';
import { acessoAtivo, assinatura, instalarSaas } from './saas.js';
import { readFile } from 'node:fs/promises';
import { startupStep, initMigrationLedger } from './startup.js';
import bcrypt from 'bcryptjs';
import cors from 'cors';
import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import jwt from 'jsonwebtoken';
import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import pg from 'pg';
import { z } from 'zod';

const { Pool } = pg;
const app = express();
const port = Number(process.env.PORT || 3333);
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL não configurada. Copie .env.example para .env.');
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.includes('CHANGE_ME')) throw new Error('Configure JWT_SECRET com um segredo aleatório de pelo menos 32 caracteres; não use o valor de exemplo.');
const databaseUrl = process.env.DATABASE_URL;

if (typeof databaseUrl !== 'string' || databaseUrl.trim() === '') {
  throw new Error('DATABASE_URL está vazia ou não foi carregada.');
}

const pool = new Pool({
  connectionString: databaseUrl,
  ssl: process.env.PG_SSL === 'true'
    ? { rejectUnauthorized: false }
    : undefined,
  max: Math.min(50, Math.max(1, Number(process.env.PG_POOL_MAX) || 10)),
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000
});

pool.on('error', (err) => {
  console.error('Erro inesperado no pool PostgreSQL:', err.message);
});

// Render precisa encontrar a porta antes de operações de banco que possam aguardar locks.
let ready = false;
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || '*', credentials: false }));
app.get('/health', async (_req, res) => {
  if (!ready) return res.status(503).json({ok:false,service:'TechTag API',database:'starting'});
  try {
    await pool.query({text:'SELECT 1',query_timeout:3500});
    res.json({ok:true,service:'TechTag API',database:'connected'});
  } catch {
    res.status(503).json({ok:false,service:'TechTag API',database:'unavailable'});
  }
});
app.use((_req,res,next)=>ready?next():res.set('Retry-After','5').status(503).json({erro:'Servidor inicializando. Aguarde alguns instantes.'}));
app.use(express.json({ limit: '1mb' }));
const bootTimer=setTimeout(()=>{console.error('[startup] Prazo máximo de inicialização excedido; nenhum acesso foi liberado.');process.exit(1)},180000);
await new Promise((resolve,reject)=>{
  const server=app.listen(port,'0.0.0.0',()=>{console.info('[startup] HTTP ouvindo em 0.0.0.0:'+server.address().port+'; aguardando banco');resolve()});
  server.once('error',reject);
});
await initMigrationLedger(pool);
const boot=(name,sql,tracked=true)=>startupStep(pool,name,sql,{tracked});
const migrate=async name=>boot(name,await readFile(new URL('../sql/migrations/'+name+'.sql',import.meta.url),'utf8'));

await boot('base_recuperacao_senhas', `
  CREATE TABLE IF NOT EXISTS recuperacao_senhas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    codigo_hash TEXT NOT NULL,
    expira_em TIMESTAMPTZ NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS idx_recuperacao_senhas_email ON recuperacao_senhas(email, expira_em);
  ALTER TABLE recuperacao_senhas ADD COLUMN IF NOT EXISTS tentativas INT NOT NULL DEFAULT 0;
`);
// Coluna opcional: se o usuário do banco não for dono da tabela, a API continua subindo (sem encerrar sessões antigas).
let temSenhaAlterada = true;
try { await boot('base_senha_alterada', 'ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS senha_alterada_em TIMESTAMPTZ'); }
catch (e) {
  temSenhaAlterada = false;
  console.warn('AVISO: não foi possível criar usuarios.senha_alterada_em (' + e.message + '). Rode como dono do banco: ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS senha_alterada_em TIMESTAMPTZ;');
}
// Tipo do equipamento (Desktop, Notebook...) usado nas telas de cadastro e detalhes.
try { await boot('base_tipo_equipamento', "ALTER TABLE equipamentos ADD COLUMN IF NOT EXISTS tipo_equipamento TEXT NOT NULL DEFAULT 'Desktop'"); }
catch (e) { console.warn('AVISO: não foi possível criar equipamentos.tipo_equipamento (' + e.message + '). Rode como dono do banco: ALTER TABLE equipamentos ADD COLUMN IF NOT EXISTS tipo_equipamento TEXT NOT NULL DEFAULT \'Desktop\';'); }
// Status do equipamento agora inclui "baixado": recria a restrição CHECK de bancos criados antes desta versão.
try {
  await boot('base_status_equipamento', `DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='equipamentos'::regclass AND conname='equipamentos_status_check' AND pg_get_constraintdef(oid) LIKE '%baixado%') THEN
      ALTER TABLE equipamentos DROP CONSTRAINT IF EXISTS equipamentos_status_check;
      ALTER TABLE equipamentos ADD CONSTRAINT equipamentos_status_check CHECK (status IN ('em_uso','estoque','manutencao','baixado'));
    END IF;
  END $$;`);
} catch (e) { console.warn('AVISO: não foi possível atualizar equipamentos_status_check (' + e.message + ').'); }
const SET_SENHA_ALTERADA = temSenhaAlterada ? 'senha_alterada_em=now(), ' : '';

// ---- Limite de tentativas (em memória; use Redis/gateway se houver várias instâncias) ----
const janelas = new Map();
function limitar(chave, max, janelaMs) {
  const agora = Date.now();
  const reg = janelas.get(chave);
  if (!reg || reg.fim <= agora) { janelas.set(chave, { n: 1, fim: agora + janelaMs }); return 0; }
  if (reg.n >= max) return Math.max(1, Math.ceil((reg.fim - agora) / 1000));
  reg.n += 1;
  return 0;
}
setInterval(() => { const agora = Date.now(); for (const [k, v] of janelas) if (v.fim <= agora) janelas.delete(k); }, 60_000).unref();
const bloquear = (res, segundos, msg) => res.status(429).json({ erro: msg || `Muitas tentativas. Tente novamente em ${segundos} segundos.`, aguardar: segundos });

// ---- Regras de senha (as mesmas do aplicativo): 8+ caracteres, ao menos uma letra e um número ----
const senhaNova = z.string({ required_error: 'Informe a nova senha.' })
  .min(8, 'A senha precisa ter pelo menos 8 caracteres.')
  .max(20, 'A senha pode ter no máximo 20 caracteres.')
  .regex(/[A-Za-zÀ-ÿ]/, 'A senha precisa ter ao menos uma letra.')
  .regex(/\d/, 'A senha precisa ter ao menos um número.');

const emailJsConfigurado = () => ['EMAILJS_SERVICE_ID', 'EMAILJS_TEMPLATE_ID', 'EMAILJS_PUBLIC_KEY', 'EMAILJS_PRIVATE_KEY'].every(k => Boolean(process.env[k]?.trim()));
const usarEmailJs = () => process.env.EMAIL_PROVIDER === 'emailjs';
const emailConfigurado = () => usarEmailJs() ? emailJsConfigurado() : Boolean(process.env.RESEND_API_KEY) && !/change_me/i.test(process.env.RESEND_API_KEY)
  && Boolean(process.env.EMAIL_FROM) && !process.env.EMAIL_FROM.includes('seu-dominio-verificado.com');
async function enviarEmail(para, assunto, texto, codigo) {
  try {
    if (usarEmailJs() && !codigo) return true;
    const r = usarEmailJs() ? await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ service_id: process.env.EMAILJS_SERVICE_ID, template_id: process.env.EMAILJS_TEMPLATE_ID, user_id: process.env.EMAILJS_PUBLIC_KEY, accessToken: process.env.EMAILJS_PRIVATE_KEY, template_params: { to_email: para, to_name: 'usuário', codigo, validade: '15 minutos', app_name: 'TechTag' } }),
    }) : await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [para], subject: assunto, text: texto }),
    });
    if (!r.ok) console.error('Falha no provedor de e-mail:', usarEmailJs() ? 'EmailJS' : 'Resend', r.status);
    return r.ok;
  } catch (e) { console.error('Falha no envio de e-mail:', e.name); return false; }
}
const hashCodigo = (email, codigo) => createHmac('sha256', process.env.JWT_SECRET).update(`${email}:${codigo}`).digest('hex');
const iguais = (a, b) => { const x = Buffer.from(a, 'hex'), y = Buffer.from(b, 'hex'); return x.length === y.length && timingSafeEqual(x, y); };



const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const tokenFor = (user) => jwt.sign({ sub: user.id, instituicaoId: user.instituicao_id, papel: user.papel }, process.env.JWT_SECRET, { expiresIn: '30m', issuer: 'techtag-api', audience: 'techtag-app' });
const auth = asyncRoute(async (req, res, next) => {
  const raw = req.headers.authorization || '';
  if (!raw.startsWith('Bearer ')) return res.status(401).json({ erro: 'Autenticação necessária.' });
  let payload;
  try {
    payload = jwt.verify(raw.slice(7), process.env.JWT_SECRET, { issuer: 'techtag-api', audience: 'techtag-app' });
  } catch { return res.status(401).json({ erro: 'Token inválido ou expirado.' }); }
  // Database or subscription lookup failures are server errors, not expired logins.
  const q = await pool.query('SELECT u.id,u.nome,u.email,u.papel,u.instituicao_id,u.ativo,(to_jsonb(u)->>\'senha_alterada_em\')::timestamptz AS senha_alterada_em,i.nome AS instituicao_nome,i.tipo AS instituicao_tipo,i.limite_usuarios,i.codigo_convite FROM usuarios u JOIN instituicoes i ON i.id=u.instituicao_id WHERE u.id=$1', [payload.sub]);
  if (!q.rowCount || !q.rows[0].ativo) return res.status(401).json({ erro: 'Sessão inválida ou usuário inativo.' });
  const alterada = q.rows[0].senha_alterada_em;
  if (alterada && payload.iat < Math.floor(new Date(alterada).getTime() / 1000)) return res.status(401).json({ erro: 'Sua senha foi alterada. Entre novamente.' });
  req.user = q.rows[0];
  const path=req.path;
  if (/^\/api\/(equipamentos|contratos|responsaveis|historico|lixeira|equipe|operacoes)(\/|$)/.test(path)) {
    const a=await assinatura(pool,req.user.instituicao_id);
    req.plano=a;
    if (!acessoAtivo(a) && !['/api/equipe/sair','/api/equipe/entrar'].includes(path)) return res.status(403).json({erro:'Assinatura inativa. Consulte seu plano.'});
    if ((path.startsWith('/api/contratos') || path.startsWith('/api/lixeira/contratos/')) && !a?.contratos) return res.status(403).json({erro:'Contratos não incluídos no plano.'});
    if (path.includes('/documento') && !a?.documentos) return res.status(403).json({erro:'Documentos não incluídos no plano.'});
    if (path.startsWith('/api/equipe') && !a?.equipe && !['/api/equipe/sair','/api/equipe/entrar'].includes(path)) return res.status(403).json({erro:'Equipe não incluída no plano.'});
  }
  next();
});
const admin = (req, res, next) => req.user?.papel === 'admin' ? next() : res.status(403).json({ erro: 'Apenas administradores podem realizar esta ação.' });
/** Membros podem criar e editar apenas equipamentos. */
const permissaoEscrita = resource => (req, res, next) => resource !== 'equipamentos' && req.user?.papel !== 'admin'
  ? res.status(403).json({ erro: 'Apenas o administrador pode alterar este recurso.' }) : next();
const registerSchema = z.object({ nome: z.string().trim().min(2).max(120), email: z.string().trim().email().max(254), senha: senhaNova, tipo: z.enum(['individual', 'profissional']).default('individual'), nomeInstituicao: z.string().trim().max(160).optional(), codigoConvite: z.string().trim().max(32).optional(), sessao: z.enum(['web','web_persistente']).optional() });
app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const input = registerSchema.parse(req.body); const email = input.email.toLowerCase();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const exists = await client.query('SELECT 1 FROM usuarios WHERE email=$1', [email]);
    if (exists.rowCount) { await client.query('ROLLBACK'); return res.status(409).json({ erro: 'Este e-mail já está cadastrado.' }); }
    const userId = randomUUID();
    let instId, instName, instType, limit, invite, role = 'admin';
    if (input.codigoConvite) {
      const found = await client.query("SELECT i.id,i.nome,i.tipo,COALESCE(p.limite_usuarios,i.limite_usuarios) AS limite_usuarios,i.codigo_convite FROM instituicoes i JOIN assinaturas a ON a.instituicao_id=i.id JOIN planos p ON p.codigo=a.plano_codigo WHERE i.codigo_convite=$1 AND i.tipo='profissional' AND p.equipe AND a.status IN ('ativa','avaliacao') AND (a.expira_em IS NULL OR a.expira_em>now()) FOR UPDATE OF i", [input.codigoConvite.toUpperCase()]);
      if (!found.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ erro: 'Código de convite inválido.' }); }
      const inst = found.rows[0];
      const count = await client.query('SELECT count(*)::int AS total FROM usuarios WHERE instituicao_id=$1 AND ativo=true', [inst.id]);
      if (count.rows[0].total >= inst.limite_usuarios) { await client.query('ROLLBACK'); return res.status(409).json({ erro: 'Esta equipe atingiu o limite de usuários.' }); }
      instId = inst.id; instName = inst.nome; instType = inst.tipo; limit = inst.limite_usuarios; invite = inst.codigo_convite; role = 'membro';
    } else {
      instId = randomUUID();
      instType = input.tipo;
      limit = input.tipo === 'profissional' ? 4 : 1;
      invite = input.tipo === 'profissional' ? randomBytes(4).toString('hex').toUpperCase() : null;
      instName = input.tipo === 'profissional' ? (input.nomeInstituicao || '').trim() : `${input.nome} (individual)`;
      if (!instName) { await client.query('ROLLBACK'); return res.status(400).json({ erro: 'Informe o nome da instituição.' }); }
      await client.query('INSERT INTO instituicoes(id,nome,tipo,limite_usuarios,codigo_convite) VALUES($1,$2,$3,$4,$5)', [instId, instName, instType, limit, invite]);
    }
    await client.query('INSERT INTO usuarios(id,instituicao_id,nome,email,papel,senha_hash) VALUES($1,$2,$3,$4,$5,$6)', [userId, instId, input.nome, email, role, await bcrypt.hash(input.senha, 12)]);
    await client.query('COMMIT');
    const user = { id: userId, instituicao_id: instId, nome: input.nome, email, papel: role, instituicao_nome: instName, instituicao_tipo: instType, limite_usuarios: limit, codigo_convite: invite };
    res.status(201).json({ token: tokenFor(user), usuario: { id: userId, nome: input.nome, email, papel: role }, instituicao: { id: instId, nome: instName, tipo: instType, limite_usuarios: limit, codigo_convite: invite } });
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));
app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const input = z.object({ email: z.string().email(), senha: z.string().min(1), sessao: z.enum(['web','web_persistente']).optional() }).parse(req.body);
  const chaveLogin = `login:${req.ip}:${input.email.trim().toLowerCase()}`;
  const espera = limitar(chaveLogin, 10, 15 * 60_000);
  if (espera) return bloquear(res, espera, 'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.');
  const q = await pool.query('SELECT u.id,u.nome,u.email,u.papel,u.instituicao_id,u.ativo,u.senha_hash,i.nome AS instituicao_nome,i.tipo AS instituicao_tipo,i.limite_usuarios,i.codigo_convite FROM usuarios u JOIN instituicoes i ON i.id=u.instituicao_id WHERE u.email=$1', [input.email.trim().toLowerCase()]);
  const user = q.rows[0]; if (!user || !user.ativo || !(await bcrypt.compare(input.senha, user.senha_hash))) return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
  janelas.delete(chaveLogin);
  const { senha_hash, ...publicUser } = user; res.json({ token: tokenFor(user), usuario: { id: user.id, nome: user.nome, email: user.email, papel: user.papel }, instituicao: { id: user.instituicao_id, nome: user.instituicao_nome, tipo: user.instituicao_tipo, limite_usuarios: user.limite_usuarios, codigo_convite: user.codigo_convite } });
}));
app.get('/api/auth/me', auth, (req, res) => { const u = req.user; res.json({ usuario: { id: u.id, nome: u.nome, email: u.email, papel: u.papel }, instituicao: { id: u.instituicao_id, nome: u.instituicao_nome, tipo: u.instituicao_tipo, limite_usuarios: u.limite_usuarios, codigo_convite: u.codigo_convite } }); });
app.patch('/api/auth/me', auth, asyncRoute(async (req, res) => { const input = z.object({ nome: z.string().trim().min(2).max(120), email: z.string().trim().email().max(254) }).parse(req.body); const q = await pool.query('UPDATE usuarios SET nome=$1,email=$2 WHERE id=$3 RETURNING id,nome,email,papel', [input.nome, input.email.toLowerCase(), req.user.id]); res.json({ usuario: q.rows[0] }); }));

// A troca de senha exige validação por e-mail: use /api/auth/forgot-password e /api/auth/reset-password.
app.post('/api/auth/change-password', auth, (_req, res) => res.status(403).json({
  erro: 'A troca de senha exige confirmação por e-mail. Solicite o código em /api/auth/forgot-password e conclua em /api/auth/reset-password.',
}));

const MAX_TENTATIVAS_CODIGO = 5;

app.post('/api/auth/forgot-password', asyncRoute(async (req, res) => {
  const input = z.object({ email: z.string().trim().email('Informe um e-mail válido.').max(254) }).parse(req.body);
  if (!emailConfigurado()) {
    return res.status(503).json({ erro: 'Recuperação por e-mail ainda não está configurada no servidor. Confira EMAIL_PROVIDER e as credenciais do provedor no servidor.' });
  }
  const email = input.email.toLowerCase();
  // Os limites valem para qualquer e-mail (cadastrado ou não), para não revelar quem tem conta.
  const esperaIp = limitar(`forgot:ip:${req.ip}`, 10, 60 * 60_000);
  if (esperaIp) return bloquear(res, esperaIp);
  const esperaEmail = limitar(`forgot:email:${email}`, 1, 60_000);
  if (esperaEmail) return bloquear(res, esperaEmail, `Aguarde ${esperaEmail} segundos para pedir outro código.`);
  const user = await pool.query('SELECT id FROM usuarios WHERE email=$1 AND ativo=true', [email]);
  // Resposta genérica para não revelar se um e-mail está cadastrado.
  if (!user.rowCount) return res.json({ ok: true, mensagem: 'Se a conta existir, o código será enviado.' });
  const codigo = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await pool.query('DELETE FROM recuperacao_senhas WHERE email=$1', [email]);
  await pool.query(
    "INSERT INTO recuperacao_senhas(email,codigo_hash,expira_em,tentativas) VALUES($1,$2,now() + interval '15 minutes',0)",
    [email, hashCodigo(email, codigo)],
  );
  const enviado = await enviarEmail(email, 'Código de recuperação da senha do TechTag', `Seu código para redefinir a senha do TechTag é ${codigo}. Ele expira em 15 minutos e só funciona uma vez. Se você não solicitou esta alteração, ignore este e-mail.`, codigo);
  if (!enviado) {
    await pool.query('DELETE FROM recuperacao_senhas WHERE email=$1', [email]);
    janelas.delete(`forgot:email:${email}`);
    return res.status(503).json({ erro: 'Não foi possível enviar o e-mail de recuperação. Tente novamente mais tarde.' });
  }
  res.json({ ok: true, mensagem: 'Se a conta existir, o código será enviado.' });
}));

const dadosCodigo = z.object({ email: z.string().trim().email().max(254), codigo: z.string().regex(/^\d{6}$/) });
async function validarCodigo(client, email, codigo) {
  const rec = await client.query('SELECT id,codigo_hash,expira_em,tentativas FROM recuperacao_senhas WHERE email=$1 ORDER BY criado_em DESC LIMIT 1 FOR UPDATE', [email]);
  const registro = rec.rows[0];
  if (!registro || new Date(registro.expira_em) <= new Date() || registro.tentativas >= MAX_TENTATIVAS_CODIGO) return null;
  if (!iguais(hashCodigo(email, codigo), registro.codigo_hash)) {
    await client.query('UPDATE recuperacao_senhas SET tentativas=tentativas+1 WHERE id=$1', [registro.id]);
    return null;
  }
  return registro;
}
async function processarCodigo(req, res, redefinir) {
  const input = (redefinir ? dadosCodigo.extend({ novaSenha: senhaNova }) : dadosCodigo).parse(req.body);
  const email = input.email.toLowerCase();
  const espera = limitar(`reset:ip:${req.ip}`, 20, 15 * 60_000);
  if (espera) return bloquear(res, espera);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const registro = await validarCodigo(client, email, input.codigo);
    if (!registro) {
      await client.query('COMMIT');
      return res.status(400).json({ erro: 'Código inválido, expirado ou limite de tentativas atingido.' });
    }
    if (redefinir) {
      const atualizado = await client.query(`UPDATE usuarios SET senha_hash=$1, ${SET_SENHA_ALTERADA}atualizado_em=now() WHERE email=$2 AND ativo=true RETURNING id`, [await bcrypt.hash(input.novaSenha, 12), email]);
      if (!atualizado.rowCount) { await client.query('ROLLBACK'); return res.status(400).json({ erro: 'Código inválido ou expirado.' }); }
      await client.query('DELETE FROM recuperacao_senhas WHERE email=$1', [email]);
    }
    await client.query('COMMIT');
    if (redefinir) {
      janelas.delete(`login:${req.ip}:${email}`);
      if (emailConfigurado() && !usarEmailJs()) void enviarEmail(email, 'Sua senha do TechTag foi redefinida', 'Se não foi você, solicite uma nova redefinição.');
    }
    return res.json({ ok: true });
  } catch (erro) { await client.query('ROLLBACK'); throw erro; }
  finally { client.release(); }
}
app.post('/api/auth/verify-reset-code', asyncRoute((req, res) => processarCodigo(req, res, false)));
app.post('/api/auth/reset-password', asyncRoute((req, res) => processarCodigo(req, res, true)));

const TIPOS_EQUIPAMENTO = ['Desktop', 'Notebook', 'Servidor', 'Access Point (AP)', 'Switch', 'Roteador', 'Firewall', 'Impressora', 'Tablet', 'Smartphone', 'Outro'];
const STATUS_EQUIPAMENTO = ['em_uso', 'estoque', 'manutencao', 'baixado'];
const TIPOS_COM_MONITOR = ['Desktop', 'Servidor'];
/** Regras de negócio do equipamento (valem para cadastro e edição, mesmo que o app seja burlado). */
function validarEquipamento(m, atual, exigirContrato = true) {
  const tipoEq = m.tipo_equipamento || 'Desktop';
  if (!['Proprio', 'Locado'].includes(m.tipo)) return 'Propriedade inválida (use Proprio ou Locado).';
  if (m.status && !STATUS_EQUIPAMENTO.includes(m.status)) return 'Status inválido.';
  if (!TIPOS_EQUIPAMENTO.includes(tipoEq) && tipoEq !== atual?.tipo_equipamento) return `Tipo de equipamento inválido: ${tipoEq}.`;
  if (m.tipo === 'Locado' && exigirContrato && !m.contrato_id) return 'Equipamento locado deve estar vinculado a um contrato.';
  if (m.tipo === 'Proprio' && !String(m.patrimonio || '').trim()) return 'O número de patrimônio é obrigatório para equipamentos próprios.';
  let monitores = m.monitores;
  if (typeof monitores === 'string') { try { monitores = JSON.parse(monitores); } catch { monitores = []; } }
  const qtdMonitores = Array.isArray(monitores) ? monitores.filter(x => String(x).trim()).length : 0;
  if (qtdMonitores && !TIPOS_COM_MONITOR.includes(tipoEq)) return 'Número de série de monitor só se aplica a Desktop ou Servidor.';
  if (['estoque', 'baixado'].includes(m.status) && String(m.responsavel || '').trim()) return 'Equipamento disponível em estoque ou baixado não pode ter responsável.';
  return null;
}
/** Limites de caracteres por campo (espelham os do app). Só os campos enviados são conferidos. */
const LIMITES_CAMPOS = {
  equipamentos: { hostname: 30, patrimonio: 20, serie: 20, numero_serie_desktop: 20, marca: 30, modelo: 40, empresa_locadora: 60, localizacao: 60, responsavel: 80 },
  contratos: { fornecedor: 60, numero: 20, observacoes: 300 },
  responsaveis: { nome: 80, email: 100, telefone: 20, setor: 40, unidade: 40 },
  historico: { hostname: 30, tipo: 20, titulo: 60, descricao: 300, autor: 80 },
};
const TIPOS_CONTRATO = ["locacao","prestacao_servicos","manutencao","licenciamento","comodato","compra","suporte","outros"];
function validarLimites(resource, data) {
  if(resource==='contratos'&&data.tipo_contrato!==undefined&&!TIPOS_CONTRATO.includes(data.tipo_contrato))return 'Tipo de contrato inválido.';
  for (const campo of ['data_inicio','data_vencimento','vencimento']) {
    const v=data[campo]; if(v==null||v==='')continue;
    if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return `Data inválida: ${campo}.`;
    const d=new Date(v+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v||v.startsWith('0000'))return `Data inválida: ${campo}.`;
  }
  if(data.data_inicio&&data.data_vencimento&&data.data_inicio>data.data_vencimento)return 'Vencimento anterior ao início.';
  for (const [campo, max] of Object.entries(LIMITES_CAMPOS[resource] || {})) {
    const valor = data[campo];
    if (typeof valor === 'string' && valor.length > max) return `O campo ${campo} aceita no máximo ${max} caracteres.`;
  }
  if (resource === 'responsaveis' && typeof data.telefone === 'string' && data.telefone.trim()) {
    const digitos = data.telefone.replace(/\D/g, '');
    if (digitos.length < 10 || digitos.length > 11) return 'Telefone inválido. Informe o DDD e o número (10 ou 11 dígitos).';
  }
  if (resource === 'equipamentos' && Array.isArray(data.monitores) && data.monitores.some(m => String(m).length > 20)) return 'O número de série do monitor aceita no máximo 20 caracteres.';
  return null;
}
/** O contrato informado precisa existir na instituição do usuário. */
async function validarContratoDaInstituicao(m, req) {
  if (!m.contrato_id) return null;
  const c = await pool.query("SELECT 1 FROM contratos WHERE id=$1 AND instituicao_id=$2 AND excluido_em IS NULL AND tipo_contrato='locacao'", [m.contrato_id, req.user.instituicao_id]);
  return c.rowCount ? null : 'Selecione um contrato de locação válido nesta instituição.';
}
const resources = {
  equipamentos: {
    fields: [
      'hostname',
      'patrimonio',
      'marca',
      'modelo',
      'tipo_equipamento',
      'serie',
      'tipo',
      'status',
      'numero_serie_desktop',
      'responsavel',
      'vencimento',
      'localizacao',
      'empresa_locadora',
      'monitores',
      'contrato_id',
      'responsavel_id'
    ],
    required: ['hostname', 'tipo'],
    adminDelete: true
  },
  contratos: { fields: ['tipo_contrato','fornecedor', 'numero', 'data_inicio', 'data_vencimento', 'observacoes'], required: ['fornecedor', 'numero', 'data_inicio', 'data_vencimento'], adminDelete: true },
  responsaveis: { fields: ['nome', 'email', 'telefone', 'setor', 'unidade'], required: ['nome'], adminDelete: true },
  historico: { fields: ['equipamento_id', 'hostname', 'tipo', 'titulo', 'descricao', 'autor', 'criado_em'], required: ['equipamento_id', 'hostname', 'tipo', 'titulo', 'autor'], adminDelete: true }
};
const trashResources = ['equipamentos','contratos','responsaveis'];
await boot('base_lixeira',trashResources.map(t=>`ALTER TABLE ${t} ADD COLUMN IF NOT EXISTS excluido_em TIMESTAMPTZ; ALTER TABLE ${t} ADD COLUMN IF NOT EXISTS excluido_por TEXT;`).join(' '));
await migrate('001_saas');
await migrate('003_checkout');
await migrate('004_requests');
await migrate('005_direct');
instalarSaas(app,pool,auth,asyncRoute);
await migrate('008_recurring_billing');
await migrate('011_financial_dashboard');
installAcceptanceHistory(app,pool,auth,asyncRoute);
// Non-secret startup diagnostics: expose only configuration checks, never key or token values.
{
 const cfg=billingConfig();
 const validMode=['legacy','sandbox','production'].includes(cfg.mode);
 const e=process.env;
 const missing=[];
 if(!validMode)missing.push('ASAAS_BILLING_MODE');
 else if(cfg.production){
  if(e.ASAAS_PRODUCTION_ENABLED!=='true')missing.push('ASAAS_PRODUCTION_ENABLED');
  if(!cfg.key||cfg.key===e.ASAAS_API_KEY?.trim()||cfg.key.startsWith('$aact_hmlg_'))missing.push('ASAAS_PRODUCTION_API_KEY');
  if(cfg.token.length<32||cfg.token===e.ASAAS_WEBHOOK_TOKEN?.trim())missing.push('ASAAS_PRODUCTION_WEBHOOK_TOKEN');
  if((e.TECHTAG_LEGAL_PROVIDER?.trim()||'').length<8)missing.push('TECHTAG_LEGAL_PROVIDER');
  if((e.TECHTAG_LEGAL_ADDRESS?.trim()||'').length<10)missing.push('TECHTAG_LEGAL_ADDRESS');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.TECHTAG_SUPPORT_EMAIL?.trim()||''))missing.push('TECHTAG_SUPPORT_EMAIL');
  if((e.TECHTAG_DATA_RETENTION?.trim()||'').length<15)missing.push('TECHTAG_DATA_RETENTION');
  if(e.TECHTAG_TERMS_APPROVED_HASH!==billingDocument().hash)missing.push('TECHTAG_TERMS_APPROVED_HASH');
 }else{
  if(e.ASAAS_SANDBOX_ENABLED!=='true')missing.push('ASAAS_SANDBOX_ENABLED');
  if(!cfg.key)missing.push('ASAAS_API_KEY');
 }
 console.info('[billing-config] '+JSON.stringify({modo:validMode?cfg.mode:'invalido',habilitado:cfg.mode==='legacy'?missing.length===0:cfg.configured,pendencias:missing}));
}
if(billingMode()!=='legacy')installRecurringBilling(app,pool,auth,asyncRoute);
if(['legacy','sandbox'].includes(billingMode()))installCheckout(app,pool,auth,asyncRoute);
await migrate('002_platform');
await migrate('010_platform_management');
installPlatform(app,pool,auth,asyncRoute);
await migrate('006_operations');
await migrate('007_contract_types');
installOperations(app,pool,auth,asyncRoute);
await migrate('009_network_inventory');
installNetworkInventory(app,pool,auth,asyncRoute);
app.get('/api/lixeira', auth, admin, asyncRoute(async (req,res)=>{
  const plano=await assinatura(pool,req.user.instituicao_id);
  const results=await Promise.all(trashResources.filter(t=>t!=='contratos'||plano?.contratos).map(async t=> (await pool.query(`SELECT *, '${t}' AS recurso FROM ${t} WHERE instituicao_id=$1 AND excluido_em IS NOT NULL`,[req.user.instituicao_id])).rows));
  res.json(results.flat().sort((a,b)=>new Date(b.excluido_em)-new Date(a.excluido_em)));
}));
app.post('/api/lixeira/:recurso/:id/restaurar', auth, admin, asyncRoute(async(req,res)=>{
  const t=req.params.recurso;if(!trashResources.includes(t))return res.status(400).json({erro:'Recurso inválido.'});
  const q=await pool.query(`UPDATE ${t} SET excluido_em=NULL,excluido_por=NULL,atualizado_em=now() WHERE id=$1 AND instituicao_id=$2 AND excluido_em IS NOT NULL RETURNING *`,[req.params.id,req.user.instituicao_id]);
  if(!q.rowCount)return res.status(404).json({erro:'Registro não encontrado na lixeira.'});res.json(q.rows[0]);
}));
async function moverLixeira(req,res,t){
  if(!trashResources.includes(t))return res.status(405).json({erro:'Recurso não permitido.'});
  const q=await pool.query(`UPDATE ${t} SET excluido_em=COALESCE(excluido_em,now()),excluido_por=COALESCE(excluido_por,$3),atualizado_em=now() WHERE id=$1 AND instituicao_id=$2 RETURNING id`,[req.params.id,req.user.instituicao_id,req.user.nome]);
  if(!q.rowCount)return res.status(404).json({erro:'Registro não encontrado.'});res.status(204).end();
}
app.post('/api/lixeira/:recurso/:id',auth,admin,asyncRoute(async(req,res)=>moverLixeira(req,res,req.params.recurso)));
// Documentos privados: metadados separados para não expor caminhos no CRUD comum.
await boot('base_documentos',`CREATE TABLE IF NOT EXISTS documentos_contratuais (
 contrato_id UUID PRIMARY KEY REFERENCES contratos(id), instituicao_id UUID NOT NULL,
 caminho TEXT NOT NULL, nome TEXT NOT NULL, tamanho INTEGER NOT NULL,
 autor TEXT NOT NULL, criado_em TIMESTAMPTZ NOT NULL DEFAULT now())`);
await boot('base_anexos',`CREATE TABLE IF NOT EXISTS anexos_contratuais (
 id UUID PRIMARY KEY, contrato_id UUID NOT NULL REFERENCES contratos(id), instituicao_id UUID NOT NULL,
 caminho TEXT NOT NULL, nome TEXT NOT NULL, categoria TEXT NOT NULL, tamanho INTEGER NOT NULL,
 autor TEXT NOT NULL, criado_em TIMESTAMPTZ NOT NULL DEFAULT now())`);
await boot('base_indice_anexos','CREATE INDEX IF NOT EXISTS anexos_contrato_idx ON anexos_contratuais(instituicao_id, contrato_id)');
const empresarial = (req,res,next) => req.user.instituicao_tipo === 'profissional' ? next() : res.status(403).json({erro:'Disponível apenas para administradores empresariais.'});
const storage = async (method,path,body) => {
 const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_SECRET_KEY;
 if(!url || !key) throw new Error('Storage não configurado.');
 const bucket=encodeURIComponent(process.env.SUPABASE_STORAGE_BUCKET || 'contratos');
 const response=await fetch(`${url.replace(/\/$/,'')}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`,{method,headers:{apikey:key,...(key.startsWith('eyJ')?{Authorization:`Bearer ${key}`} : {}),...(body?{'Content-Type':'application/pdf'}:{})},body,signal:AbortSignal.timeout(60000)});
 if(!response.ok) throw new Error(`Storage HTTP ${response.status}`); return response;
};
const documentoContrato = async (req,res,next) => {
 try { if(!z.string().uuid().safeParse(req.params.id).success) return res.status(400).json({erro:'Contrato inválido.'});
 const q=await pool.query('SELECT id FROM contratos WHERE id=$1 AND instituicao_id=$2 AND excluido_em IS NULL',[req.params.id,req.user.instituicao_id]);
 if(!q.rowCount)return res.status(404).json({erro:'Contrato não encontrado.'}); next(); }catch(e){next(e)}
};
app.get('/api/contratos/documentos/relatorio',auth,admin,empresarial,asyncRoute(async(req,res)=>{
 const q=await pool.query(`SELECT d.contrato_id::text AS id,c.numero,c.fornecedor,d.nome,'Principal' AS categoria,d.tamanho,d.autor,d.criado_em FROM documentos_contratuais d JOIN contratos c ON c.id=d.contrato_id AND c.instituicao_id=d.instituicao_id WHERE d.instituicao_id=$1 AND c.excluido_em IS NULL UNION ALL SELECT a.id::text,c.numero,c.fornecedor,a.nome,a.categoria,a.tamanho,a.autor,a.criado_em FROM anexos_contratuais a JOIN contratos c ON c.id=a.contrato_id AND c.instituicao_id=a.instituicao_id WHERE a.instituicao_id=$1 AND c.excluido_em IS NULL ORDER BY criado_em DESC`,[req.user.instituicao_id]);res.json(q.rows);
}));
const docPath='/api/contratos/:id/documento';
const docGuard=[auth,admin,empresarial,documentoContrato];
app.get(docPath,...docGuard,asyncRoute(async(req,res)=>{
 const q=await pool.query('SELECT nome,tamanho,autor,criado_em FROM documentos_contratuais WHERE contrato_id=$1 AND instituicao_id=$2',[req.params.id,req.user.instituicao_id]);res.json(q.rows[0]||null);
}));
app.get(docPath+'/arquivo',...docGuard,asyncRoute(async(req,res)=>{
 const q=await pool.query('SELECT caminho,nome FROM documentos_contratuais WHERE contrato_id=$1 AND instituicao_id=$2',[req.params.id,req.user.instituicao_id]);if(!q.rowCount)return res.status(404).json({erro:'Documento não encontrado.'});
 const r=await storage('GET',q.rows[0].caminho);res.set({'Content-Type':'application/pdf','Cache-Control':'no-store','Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(q.rows[0].nome)}`});res.send(Buffer.from(await r.arrayBuffer()));
}));
app.put(docPath,...docGuard,express.raw({type:'application/pdf',limit:'10mb'}),asyncRoute(async(req,res)=>{
 if(!Buffer.isBuffer(req.body)||req.body.length<5||req.body.subarray(0,5).toString()!=='%PDF-')return res.status(400).json({erro:'Envie um PDF válido.'});
 let nome;try{nome=decodeURIComponent(req.get('X-File-Name')||'contrato.pdf').replace(/[\x00-\x1f\x7f/\\]/g,'_').slice(0,180)}catch{return res.status(400).json({erro:'Nome inválido.'})}
 const client=await pool.connect();const caminho=`${req.user.instituicao_id}/${req.params.id}/${randomUUID()}.pdf`;let uploaded=false,old;
 try{await client.query('BEGIN');const lock=await client.query('SELECT id FROM contratos WHERE id=$1 AND instituicao_id=$2 AND excluido_em IS NULL FOR UPDATE',[req.params.id,req.user.instituicao_id]);if(!lock.rowCount){await client.query('ROLLBACK');return res.status(404).json({erro:'Contrato não encontrado.'})}old=(await client.query('SELECT caminho FROM documentos_contratuais WHERE contrato_id=$1',[req.params.id])).rows[0];await storage('POST',caminho,req.body);uploaded=true;
 await client.query(`INSERT INTO documentos_contratuais(contrato_id,instituicao_id,caminho,nome,tamanho,autor) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(contrato_id) DO UPDATE SET caminho=EXCLUDED.caminho,nome=EXCLUDED.nome,tamanho=EXCLUDED.tamanho,autor=EXCLUDED.autor,criado_em=now()`,[req.params.id,req.user.instituicao_id,caminho,nome,req.body.length,req.user.nome]);await client.query('COMMIT');
 }catch(e){await client.query('ROLLBACK');if(uploaded)await storage('DELETE',caminho).catch(()=>{});throw e}finally{client.release()}
 if(old)await storage('DELETE',old.caminho).catch(()=>console.warn('Falha na limpeza de documento substituído'));res.json({ok:true});
}));
app.delete(docPath,...docGuard,asyncRoute(async(req,res)=>{
 const q=await pool.query('DELETE FROM documentos_contratuais WHERE contrato_id=$1 AND instituicao_id=$2 RETURNING caminho',[req.params.id,req.user.instituicao_id]);if(q.rowCount)await storage('DELETE',q.rows[0].caminho).catch(()=>console.warn('Falha na limpeza de documento removido'));res.json({ok:true});
}));
// Anexos adicionais: preserva o documento principal e a API anterior.
const anexosPath='/api/contratos/:id/documentos';
app.get(anexosPath,...docGuard,asyncRoute(async(req,res)=>{
 const q=await pool.query('SELECT id,nome,categoria,tamanho,autor,criado_em FROM anexos_contratuais WHERE contrato_id=$1 AND instituicao_id=$2 ORDER BY criado_em DESC',[req.params.id,req.user.instituicao_id]);res.json(q.rows);
}));
app.post(anexosPath,...docGuard,express.raw({type:'application/pdf',limit:'10mb'}),asyncRoute(async(req,res)=>{
 if(!Buffer.isBuffer(req.body)||req.body.subarray(0,5).toString()!=='%PDF-')return res.status(400).json({erro:'Envie um PDF válido.'});
 const categoria=String(req.query.categoria||'Outro');if(!['Contrato','Aditivo','Nota fiscal','Termo','Comprovante','Outro'].includes(categoria))return res.status(400).json({erro:'Categoria inválida.'});
 let nome;try{nome=decodeURIComponent(req.get('X-File-Name')||'anexo.pdf').replace(/[^\p{L}\p{N} ._()-]/gu,'_').slice(0,180)||'anexo.pdf'}catch{return res.status(400).json({erro:'Nome inválido.'})}
 const id=randomUUID(), caminho=`${req.user.instituicao_id}/${req.params.id}/${id}.pdf`;
 await storage('POST',caminho,req.body);
 try{const q=await pool.query(`INSERT INTO anexos_contratuais(id,contrato_id,instituicao_id,caminho,nome,categoria,tamanho,autor) SELECT $1,id,instituicao_id,$4,$5,$6,$7,$8 FROM contratos WHERE id=$2 AND instituicao_id=$3 AND excluido_em IS NULL RETURNING id`,[id,req.params.id,req.user.instituicao_id,caminho,nome,categoria,req.body.length,req.user.nome]);if(!q.rowCount){await storage('DELETE',caminho).catch(()=>{});return res.status(404).json({erro:'Contrato não encontrado.'})}}catch(e){await storage('DELETE',caminho).catch(()=>{});throw e}res.status(201).json({id});
}));
app.get(anexosPath+'/:anexo',...docGuard,asyncRoute(async(req,res)=>{
 if(!z.string().uuid().safeParse(req.params.anexo).success)return res.status(400).json({erro:'Anexo inválido.'});
 const q=await pool.query('SELECT caminho,nome FROM anexos_contratuais WHERE id=$1 AND contrato_id=$2 AND instituicao_id=$3',[req.params.anexo,req.params.id,req.user.instituicao_id]);if(!q.rowCount)return res.status(404).json({erro:'Anexo não encontrado.'});const r=await storage('GET',q.rows[0].caminho);res.set({'Content-Type':'application/pdf','Cache-Control':'no-store','Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(q.rows[0].nome)}`});res.send(Buffer.from(await r.arrayBuffer()));
}));
app.delete(anexosPath+'/:anexo',...docGuard,asyncRoute(async(req,res)=>{
 if(!z.string().uuid().safeParse(req.params.anexo).success)return res.status(400).json({erro:'Anexo inválido.'});
 const q=await pool.query('DELETE FROM anexos_contratuais WHERE id=$1 AND contrato_id=$2 AND instituicao_id=$3 RETURNING caminho',[req.params.anexo,req.params.id,req.user.instituicao_id]);if(!q.rowCount)return res.status(404).json({erro:'Anexo não encontrado.'});await storage('DELETE',q.rows[0].caminho).catch(()=>console.warn('Falha na limpeza de anexo'));res.json({ok:true});
}));
// Importação em lotes: uma transação por lote, com isolamento por instituição.
app.post('/api/equipamentos/importacao', auth, asyncRoute(async (req,res)=>{
 const inventoryMode=req.query.modo==='inventario';
 if(inventoryMode&&req.user.papel!=='admin')return res.status(403).json({erro:'Somente administradores podem importar o inventário.'});
 const rows=z.array(z.object({id:z.string().uuid(),data:z.record(z.any()),atualizar:z.boolean().optional()})).min(1).max(100).parse(req.body);
 const c=await pool.connect(), results=[]; const tenant=req.user.instituicao_id;
 try {
  await c.query('BEGIN');
  await c.query('SELECT id FROM instituicoes WHERE id=$1 FOR UPDATE',[tenant]);
  const a=await assinatura(c,tenant);
  if(!acessoAtivo(a)){await c.query('ROLLBACK');return res.status(403).json({erro:'Assinatura inativa.'});}
  for(const row of rows){
   await c.query('SAVEPOINT import_row');
   try {
    const data=Object.fromEntries(Object.entries(row.data).filter(([k])=>resources.equipamentos.fields.includes(k)&&k!=='responsavel_id'));
    if(typeof data.hostname!=='string'||!data.hostname.trim())throw Error('Hostname obrigatório.');
    if(Object.entries(data).some(([k,v])=>k==='monitores'? !Array.isArray(v)||v.some(x=>typeof x!=='string'):v!==null&&typeof v!=='string'))throw Error('Campos inválidos.');
    if(inventoryMode){
     data.hostname=data.hostname.trim();
     for(const key of ['patrimonio','serie','numero_serie_desktop'])if(typeof data[key]==='string')data[key]=data[key].trim();
     const found=await identifyInventoryImport(c,tenant,data);
     if(found){await c.query('RELEASE SAVEPOINT import_row');results.push({id:row.id,...found});continue;}
     if(!data.tipo_equipamento||!data.status)throw Error('Informe categoria e situação.');
     if(data.tipo==='Proprio'){data.contrato_id=null;data.empresa_locadora='';data.vencimento=null;}
     if(data.tipo==='Locado'&&data.contrato_id){
      if(!a.contratos||!z.string().uuid().safeParse(data.contrato_id).success)throw Error('Contrato inválido ou não incluído no plano.');
      const contract=(await c.query("SELECT fornecedor,data_vencimento::text AS vencimento FROM contratos WHERE id=$1 AND instituicao_id=$2 AND excluido_em IS NULL AND tipo_contrato='locacao'",[data.contrato_id,tenant])).rows[0];
      if(!contract)throw Error('Contrato de locação inválido.');
      data.empresa_locadora=contract.fornecedor;data.vencimento=contract.vencimento;
     }
    }
    if(data.contrato_id){if(!a.contratos||!z.string().uuid().safeParse(data.contrato_id).success||!(await c.query("SELECT 1 FROM contratos WHERE id=$1 AND instituicao_id=$2 AND excluido_em IS NULL AND tipo_contrato='locacao'",[data.contrato_id,tenant])).rowCount)throw Error('Contrato inválido ou não incluído no plano.');}
    const matches=(await c.query('SELECT * FROM equipamentos WHERE instituicao_id=$1 AND excluido_em IS NULL AND lower(trim(hostname))=lower(trim($2)) LIMIT 2',[tenant,data.hostname])).rows;
    const replay=(await c.query('SELECT id FROM equipamentos WHERE id=$1 AND instituicao_id=$2 AND excluido_em IS NULL',[row.id,tenant])).rowCount;
    if(replay){results.push({id:row.id,result:'Importado'});await c.query('RELEASE SAVEPOINT import_row');continue;}
    if(matches.length>1)throw Error('Hostname ambíguo.');
    const old=matches[0]; if(old&&(inventoryMode||!row.atualizar))throw Error('Hostname duplicado.');
    if(old&&req.user.papel!=='admin')throw Error('Somente administrador pode atualizar por importação.');
    const merged={...old,...data};const err=validarLimites('equipamentos',data)||validarEquipamento(merged,old);if(err)throw Error(err);
    const keys=Object.keys(data), vals=keys.map(k=>k==='monitores'?JSON.stringify(data[k]):data[k]);
    if(old){await c.query(`UPDATE equipamentos SET ${keys.map((k,i)=>k+'=$'+(i+1)).join(',')}, atualizado_em=now() WHERE id=$${vals.length+1} AND instituicao_id=$${vals.length+2}`,[...vals,old.id,tenant]);}
    else {const used=Number((await c.query('SELECT count(*) FROM equipamentos WHERE instituicao_id=$1 AND excluido_em IS NULL',[tenant])).rows[0].count);if(a.limite_equipamentos!=null&&used>=a.limite_equipamentos)throw Error('Limite do plano atingido.');await c.query(`INSERT INTO equipamentos (id,instituicao_id,${keys.join(',')}) VALUES (${[row.id,tenant,...vals].map((_,i)=>'$'+(i+1)).join(',')})`,[row.id,tenant,...vals]);}
    await c.query("INSERT INTO historico(id,instituicao_id,equipamento_id,hostname,tipo,titulo,descricao,autor) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",[randomUUID(),tenant,old?.id||row.id,data.hostname,old?'atualizacao':'cadastro','Importação de planilha','Registro processado em lote',req.user.nome]);
    await c.query('RELEASE SAVEPOINT import_row');results.push({id:row.id,result:old?'Atualizado':'Importado'});
   }catch(e){await c.query('ROLLBACK TO SAVEPOINT import_row');await c.query('RELEASE SAVEPOINT import_row');results.push({id:row.id,result:'Falha: '+(e.code==='23505'?'Registro duplicado.':e.code?'Dados rejeitados pelo banco.':e.message)});}
  }
  await c.query('COMMIT');res.json(results);
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}));
for (const [resource, meta] of Object.entries(resources)) {
  const table = resource;
  app.get(`/api/${resource}`, auth, asyncRoute(async (req, res) => { const q = await pool.query(`SELECT * FROM ${table} WHERE instituicao_id=$1 ${resource === 'historico' ? '' : 'AND excluido_em IS NULL'} ORDER BY criado_em DESC NULLS LAST`, [req.user.instituicao_id]); res.json(q.rows); }));
  app.post(`/api/${resource}`, auth, permissaoEscrita(resource), asyncRoute(async (req, res) => { const data = z.record(z.any()).parse(req.body); for (const f of meta.required) if (data[f] === undefined || data[f] === null || data[f] === '') return res.status(400).json({ erro: `Campo obrigatório: ${f}` }); { const erroLim = validarLimites(resource, data); if (erroLim) return res.status(400).json({ erro: erroLim }); } if (resource === 'equipamentos') { const erroEq = validarEquipamento(data) || await validarContratoDaInstituicao(data, req); if (erroEq) return res.status(400).json({ erro: erroEq }); } if (resource === 'historico') { const e = await pool.query('SELECT 1 FROM equipamentos WHERE id=$1 AND instituicao_id=$2 AND excluido_em IS NULL', [data.equipamento_id, req.user.instituicao_id]); if (!e.rowCount) return res.status(400).json({ erro: 'Equipamento não pertence a esta instituição.' }); } const keys = meta.fields.filter(k => data[k] !== undefined); const values = keys.map(k => k === 'monitores' && Array.isArray(data[k]) ? JSON.stringify(data[k]) : data[k]); const cols = ['id', 'instituicao_id', ...keys]; const clientId = typeof data.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.id) ? data.id : randomUUID(); const vals = [clientId, req.user.instituicao_id, ...values]; const placeholders = vals.map((_, i) => `$${i + 1}`); const insert = `INSERT INTO ${table} (${cols.join(',')}) VALUES (${placeholders.join(',')}) ON CONFLICT (id) DO NOTHING RETURNING *`; const q = resource === 'equipamentos' && req.user.papel !== 'admin' ? await pool.query(`WITH changed AS (${insert}), audit AS (INSERT INTO historico (id,instituicao_id,equipamento_id,hostname,tipo,titulo,descricao,autor) SELECT gen_random_uuid(),instituicao_id,id,hostname,'cadastro','Cadastro no sistema','Equipamento criado',$${vals.length+1} FROM changed) SELECT * FROM changed`, [...vals,req.user.nome]) : await pool.query(insert, vals); if (q.rowCount) { res.status(201).json(q.rows[0]); return; } const existente = await pool.query(`SELECT * FROM ${table} WHERE id=$1 AND instituicao_id=$2`, [clientId, req.user.instituicao_id]); if (existente.rows[0]?.excluido_em) return res.status(409).json({erro:'Registro está na lixeira. Restaure-o antes de editar.'}); if (!existente.rowCount) return res.status(409).json({ erro: 'Identificador já utilizado por outro registro.' }); res.status(200).json(existente.rows[0]); }));
  app.patch(`/api/${resource}/:id`, auth, permissaoEscrita(resource), asyncRoute(async (req, res) => { if (resource === 'historico') return res.status(405).json({ erro: 'Histórico é imutável; registre um novo evento.' }); const data = z.record(z.any()).parse(req.body); { const erroLim = validarLimites(resource, data); if (erroLim) return res.status(400).json({ erro: erroLim }); } if (resource === 'equipamentos') { const atualEq = await pool.query('SELECT * FROM equipamentos WHERE id=$1 AND instituicao_id=$2 AND excluido_em IS NULL', [req.params.id, req.user.instituicao_id]); if (!atualEq.rowCount) return res.status(404).json({ erro: 'Registro não encontrado.' }); const edicaoDoFormulario = data.tipo !== undefined || data.contrato_id !== undefined; const mesclado = { ...atualEq.rows[0], ...data }; const erroEq = validarEquipamento(mesclado, atualEq.rows[0], edicaoDoFormulario) || (edicaoDoFormulario ? await validarContratoDaInstituicao(mesclado, req) : null); if (erroEq) return res.status(400).json({ erro: erroEq }); } const keys = meta.fields.filter(k => data[k] !== undefined); if (!keys.length) return res.status(400).json({ erro: 'Nenhum campo válido enviado.' }); const values = keys.map(k => k === 'monitores' && Array.isArray(data[k]) ? JSON.stringify(data[k]) : data[k]); const sets = keys.map((k, i) => `${k}=$${i + 1}`); values.push(req.params.id, req.user.instituicao_id); const update = `UPDATE ${table} SET ${sets.join(',')}, atualizado_em=now() WHERE id=$${values.length - 1} AND instituicao_id=$${values.length} AND excluido_em IS NULL RETURNING *`; const q = resource === 'equipamentos' && req.user.papel !== 'admin' ? await pool.query(`WITH changed AS (${update}), audit AS (INSERT INTO historico (id,instituicao_id,equipamento_id,hostname,tipo,titulo,descricao,autor) SELECT gen_random_uuid(),instituicao_id,id,hostname,'atualizacao','Atualização de cadastro','Dados do equipamento atualizados',$${values.length+1} FROM changed) SELECT * FROM changed`, [...values,req.user.nome]) : await pool.query(update, values); if (!q.rowCount) return res.status(404).json({ erro: 'Registro não encontrado.' }); res.json(q.rows[0]); }));
  app.delete(`/api/${resource}/:id`, auth, admin, asyncRoute(async (req, res) => { if (resource === 'historico') return res.status(405).json({ erro: 'O histórico é imutável; registre um novo evento.' }); return moverLixeira(req,res,table); }));
}
app.get('/api/equipe', auth, asyncRoute(async (req, res) => { if (req.user.instituicao_tipo !== 'profissional') return res.status(400).json({ erro: 'Recurso disponível apenas para contas empresariais.' }); const q = await pool.query('SELECT id,nome,email,papel,ativo,criado_em FROM usuarios WHERE instituicao_id=$1 ORDER BY CASE papel WHEN \'admin\' THEN 0 ELSE 1 END,nome', [req.user.instituicao_id]); res.json(q.rows); }));
app.delete('/api/equipe/:id', auth, admin, asyncRoute(async (req, res) => {
  if (req.params.id === process.env.SUPER_ADMIN_USER_ID?.trim().toLowerCase()) return res.status(409).json({erro:'A conta proprietária está protegida.'});
  if (req.params.id === req.user.id) return res.status(400).json({ erro: 'O administrador não pode remover a própria conta por esta tela.' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const membro = await client.query("SELECT id,nome FROM usuarios WHERE id=$1 AND instituicao_id=$2 AND papel='membro' AND ativo FOR UPDATE", [req.params.id, req.user.instituicao_id]);
    if (!membro.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ erro: 'Membro não encontrado ou não removível.' }); }
    const instId = randomUUID();
    await client.query("INSERT INTO instituicoes(id,nome,tipo,limite_usuarios,codigo_convite) VALUES($1,$2,'individual',1,NULL)", [instId, `${membro.rows[0].nome} (individual)`]);
    await client.query("UPDATE usuarios SET instituicao_id=$1,papel='admin' WHERE id=$2", [instId, req.params.id]);
    await client.query('COMMIT');
    res.json({ ok: true, mensagem: 'Membro removido da equipe. A conta foi preservada como individual.' });
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));
app.post('/api/equipe/sair', auth, asyncRoute(async (req, res) => { if (req.user.papel === 'admin') return res.status(400).json({ erro: 'O administrador deve transferir a administração antes de sair.' }); const client = await pool.connect(); try { await client.query('BEGIN'); const instId = randomUUID(); const nome = `${req.user.nome} (individual)`; await client.query("INSERT INTO instituicoes(id,nome,tipo,limite_usuarios,codigo_convite) VALUES($1,$2,'individual',1,NULL)", [instId, nome]); await client.query("UPDATE usuarios SET instituicao_id=$1,papel='admin' WHERE id=$2", [instId, req.user.id]); await client.query('COMMIT'); res.json({ ok: true }); } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); } }));
// Usuário de conta individual entra em uma equipe (instituição profissional) por código de convite.
app.post('/api/equipe/entrar', auth, asyncRoute(async (req, res) => {
  const input = z.object({ codigo: z.string().trim().min(4).max(32) }).parse(req.body);
  if (req.user.instituicao_tipo !== 'individual') return res.status(409).json({ erro: 'Você já faz parte de uma equipe. Saia dela antes de entrar em outra.' });
  const espera = limitar(`entrar:${req.user.id}`, 10, 15 * 60_000);
  if (espera) return bloquear(res, espera, 'Muitas tentativas. Aguarde alguns minutos e tente novamente.');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query("SELECT i.id,i.nome,i.tipo,COALESCE(p.limite_usuarios,i.limite_usuarios) AS limite_usuarios,i.codigo_convite FROM instituicoes i JOIN assinaturas a ON a.instituicao_id=i.id JOIN planos p ON p.codigo=a.plano_codigo WHERE i.codigo_convite=$1 AND i.tipo='profissional' AND p.equipe AND a.status IN ('ativa','avaliacao') AND (a.expira_em IS NULL OR a.expira_em>now()) FOR UPDATE OF i", [input.codigo.toUpperCase()]);
    if (!found.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ erro: 'Código de convite inválido.' }); }
    const inst = found.rows[0];
    const count = await client.query('SELECT count(*)::int AS total FROM usuarios WHERE instituicao_id=$1 AND ativo=true', [inst.id]);
    if (count.rows[0].total >= inst.limite_usuarios) { await client.query('ROLLBACK'); return res.status(409).json({ erro: 'Esta equipe atingiu o limite de usuários.' }); }
    await client.query("UPDATE usuarios SET instituicao_id=$1,papel='membro' WHERE id=$2", [inst.id, req.user.id]);
    await client.query('COMMIT');
    res.json({
      usuario: { id: req.user.id, nome: req.user.nome, email: req.user.email, papel: 'membro' },
      instituicao: { id: inst.id, nome: inst.nome, tipo: inst.tipo, limite_usuarios: inst.limite_usuarios, codigo_convite: null },
    });
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));
app.use((err, req, res, _next) => { if (err instanceof z.ZodError) { const sen = err.issues.find(i => ['senha', 'novaSenha', 'senhaAtual', 'codigo', 'email'].includes(String(i.path[0]))); if (sen) return res.status(400).json({ erro: sen.message, detalhes: err.issues.map(i => ({ campo: i.path.join('.'), mensagem: i.message })) }); } if (err instanceof z.ZodError) return res.status(400).json({ erro: 'Dados inválidos.', detalhes: err.issues.map(i => ({ campo: i.path.join('.'), mensagem: i.message })) }); if (err.code === 'P0001' && err.message.startsWith('SAAS_')) return res.status(403).json({erro:err.message==='SAAS_LIMITE'?'Limite do plano atingido.':'Assinatura inativa.'}); if (err.code === 'P0001' && err.message==='CONTRATO_LOCACAO_VINCULADO') return res.status(409).json({erro:'Este contrato está vinculado a equipamentos locados e deve continuar como locação.'}); if (err.code === 'P0001' && err.message==='CONTRATO_NAO_LOCACAO') return res.status(400).json({erro:'O equipamento locado precisa de um contrato do tipo locação.'}); if (err.code === '23505') return res.status(409).json({ erro: 'Já existe um registro com esses dados únicos.' }); if (err.code === '23503') return res.status(400).json({ erro: 'Uma referência relacionada não existe ou pertence a outra instituição.' }); console.error('API error', err); res.status(500).json({ erro: 'Erro interno. Consulte os logs do servidor.' }); });
// Reconciliacao periodica de cobrancas pendentes; webhook continua sendo o caminho principal.
let reconciliando=false;
async function reconciliar(){if(!['legacy','sandbox'].includes(billingMode())||reconciliando||process.env.ASAAS_SANDBOX_ENABLED!=='true'||!process.env.ASAAS_API_KEY)return;reconciliando=true;try{const {rows}=await pool.query('SELECT instituicao_id FROM saas_checkout WHERE pagamento_id IS NOT NULL OR criado_em <= now() - interval \'5 minutes\' ORDER BY criado_em LIMIT 100');for(const r of rows){try{await confirm(pool,r.instituicao_id);}catch(e){console.warn('Falha na reconciliacao de pagamento',r.instituicao_id);}}}catch(e){console.warn('Falha na consulta de cobrancas pendentes');}finally{reconciliando=false;}}
setInterval(()=>void reconciliar(),60000).unref();
if(billingMode()!=='legacy'){setInterval(()=>void reconcileRecurring(pool),60000).unref();setTimeout(()=>void reconcileRecurring(pool),10000).unref();}
// Check pending attempts when the API wakes up, without delaying readiness.
setTimeout(()=>void reconciliar(),5000).unref();
ready=true;
clearTimeout(bootTimer);
console.info('[startup] TechTag API pronta; migrations concluídas e banco conectado.');


// Explicit operator preflight: read-only Asaas requests after readiness. Never log
// response bodies, identifiers, secrets or balance. Disable the flag after inspection.
async function asaasProductionPreflight(){
 const cfg=billingConfig();
 if(!cfg.production||!cfg.key||cfg.key.startsWith('$aact_hmlg_')||cfg.key===process.env.ASAAS_API_KEY?.trim()){
  console.info('[billing-preflight] configuração de produção não verificável');return;
 }
 const get=async path=>{
  try{
   const response=await fetch(cfg.endpoint+path,{method:'GET',headers:{access_token:cfg.key,Accept:'application/json','User-Agent':'TechTag/0.13.0'},redirect:'error',signal:AbortSignal.timeout(10000)});
   if(!response.ok)return {http:response.status};
   return {http:response.status,body:await response.json()};
  }catch{return {http:0}}
 };
 const [account,hooks]=await Promise.all([get('/myAccount/status/'),get('/webhooks?limit=100')]);
 const safeStatus=value=>['APPROVED','PENDING','AWAITING_APPROVAL','REJECTED','NOT_REQUIRED','EXPIRED'].includes(value)?value:null;
 const general=safeStatus(account.body?.general);
 const cadastral={dados_comerciais:safeStatus(account.body?.commercialInfo),dados_bancarios:safeStatus(account.body?.bankAccountInfo),documentacao:safeStatus(account.body?.documentation)};
 const required=['PAYMENT_CREATED','PAYMENT_UPDATED','PAYMENT_CONFIRMED','PAYMENT_RECEIVED','PAYMENT_OVERDUE','PAYMENT_DELETED','PAYMENT_REFUNDED','PAYMENT_REFUND_IN_PROGRESS','PAYMENT_CHARGEBACK_REQUESTED','PAYMENT_CHARGEBACK_DISPUTE','PAYMENT_AWAITING_CHARGEBACK_REVERSAL'];
 const matching=Array.isArray(hooks.body?.data)?hooks.body.data.filter(h=>h.url==='https://techtag-api.onrender.com/api/saas/webhook/asaas-recorrente'):[];
 const active=matching.find(h=>h.enabled===true&&h.interrupted!==true);
 const missing=active&&Array.isArray(active.events)?required.filter(event=>!active.events.includes(event)):required;
 console.info('[billing-preflight] '+JSON.stringify({conta_http:account.http,situacao:general,cadastral,webhooks_http:hooks.http,webhook_encontrado:matching.length>0,webhook_ativo:!!active,token_confirmado:!!active&&typeof active.authToken==='string'&&active.authToken===cfg.token,eventos_pendentes:missing}));
}
if(process.env.TECHTAG_ASAAS_PREFLIGHT==='true')void asaasProductionPreflight();
