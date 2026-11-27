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
  max: 10,
  idleTimeoutMillis: 30000
});

pool.on('error', (err) => {
  console.error('Erro inesperado no pool PostgreSQL:', err.message);
});

await pool.query(`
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
try { await pool.query('ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS senha_alterada_em TIMESTAMPTZ'); }
catch (e) {
  temSenhaAlterada = false;
  console.warn('AVISO: não foi possível criar usuarios.senha_alterada_em (' + e.message + '). Rode como dono do banco: ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS senha_alterada_em TIMESTAMPTZ;');
}
// Tipo do equipamento (Desktop, Notebook...) usado nas telas de cadastro e detalhes.
try { await pool.query("ALTER TABLE equipamentos ADD COLUMN IF NOT EXISTS tipo_equipamento TEXT NOT NULL DEFAULT 'Desktop'"); }
catch (e) { console.warn('AVISO: não foi possível criar equipamentos.tipo_equipamento (' + e.message + '). Rode como dono do banco: ALTER TABLE equipamentos ADD COLUMN IF NOT EXISTS tipo_equipamento TEXT NOT NULL DEFAULT \'Desktop\';'); }
// Status do equipamento agora inclui "baixado": recria a restrição CHECK de bancos criados antes desta versão.
try {
  await pool.query('ALTER TABLE equipamentos DROP CONSTRAINT IF EXISTS equipamentos_status_check');
  await pool.query("ALTER TABLE equipamentos ADD CONSTRAINT equipamentos_status_check CHECK (status IN ('em_uso','estoque','manutencao','baixado'))");
} catch (e) { console.warn('AVISO: não foi possível atualizar equipamentos_status_check (' + e.message + ').'); }
const SET_SENHA_ALTERADA = temSenhaAlterada ? 'senha_alterada_em=now(), ' : '';
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);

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
  .max(128, 'A senha pode ter no máximo 128 caracteres.')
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

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || '*', credentials: false }));
app.use(express.json({ limit: '1mb' }));
app.get('/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true, service: 'TechTag API', database: 'connected' }); }
  catch { res.status(503).json({ ok: false, service: 'TechTag API', database: 'unavailable' }); }
});

const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const tokenFor = user => jwt.sign({ sub: user.id, instituicaoId: user.instituicao_id, papel: user.papel }, process.env.JWT_SECRET, { expiresIn: '7d', issuer: 'techtag-api', audience: 'techtag-app' });
const auth = asyncRoute(async (req, res, next) => {
  const raw = req.headers.authorization || '';
  if (!raw.startsWith('Bearer ')) return res.status(401).json({ erro: 'Autenticação necessária.' });
  try {
    const payload = jwt.verify(raw.slice(7), process.env.JWT_SECRET, { issuer: 'techtag-api', audience: 'techtag-app' });
    const q = await pool.query('SELECT u.id,u.nome,u.email,u.papel,u.instituicao_id,u.ativo,(to_jsonb(u)->>\'senha_alterada_em\')::timestamptz AS senha_alterada_em,i.nome AS instituicao_nome,i.tipo AS instituicao_tipo,i.limite_usuarios,i.codigo_convite FROM usuarios u JOIN instituicoes i ON i.id=u.instituicao_id WHERE u.id=$1', [payload.sub]);
    if (!q.rowCount || !q.rows[0].ativo) return res.status(401).json({ erro: 'Sessão inválida ou usuário inativo.' });
    const alterada = q.rows[0].senha_alterada_em;
    if (alterada && payload.iat < Math.floor(new Date(alterada).getTime() / 1000)) return res.status(401).json({ erro: 'Sua senha foi alterada. Entre novamente.' });
    req.user = q.rows[0]; next();
  } catch { return res.status(401).json({ erro: 'Token inválido ou expirado.' }); }
});
const admin = (req, res, next) => req.user?.papel === 'admin' ? next() : res.status(403).json({ erro: 'Apenas administradores podem realizar esta ação.' });
/** Contratos: criar, editar e excluir é permitido somente ao administrador. */
const soAdminContratos = resource => (req, res, next) => resource === 'contratos' && req.user?.papel !== 'admin'
  ? res.status(403).json({ erro: 'Apenas o administrador pode criar, editar ou excluir contratos.' }) : next();
const registerSchema = z.object({ nome: z.string().trim().min(2).max(120), email: z.string().trim().email().max(254), senha: senhaNova, tipo: z.enum(['individual', 'profissional']).default('individual'), nomeInstituicao: z.string().trim().max(160).optional(), codigoConvite: z.string().trim().max(32).optional() });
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
      const found = await client.query("SELECT id,nome,tipo,limite_usuarios,codigo_convite FROM instituicoes WHERE codigo_convite=$1 AND tipo='profissional' FOR UPDATE", [input.codigoConvite.toUpperCase()]);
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
  const input = z.object({ email: z.string().email(), senha: z.string().min(1) }).parse(req.body);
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
function validarLimites(resource, data) {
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
  const c = await pool.query('SELECT 1 FROM contratos WHERE id=$1 AND instituicao_id=$2', [m.contrato_id, req.user.instituicao_id]);
  return c.rowCount ? null : 'Contrato não encontrado nesta instituição.';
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
  contratos: { fields: ['fornecedor', 'numero', 'data_inicio', 'data_vencimento', 'observacoes'], required: ['fornecedor', 'numero', 'data_inicio', 'data_vencimento'], adminDelete: true },
  responsaveis: { fields: ['nome', 'email', 'telefone', 'setor', 'unidade'], required: ['nome'], adminDelete: true },
  historico: { fields: ['equipamento_id', 'hostname', 'tipo', 'titulo', 'descricao', 'autor', 'criado_em'], required: ['equipamento_id', 'hostname', 'tipo', 'titulo', 'autor'], adminDelete: true }
};
for (const [resource, meta] of Object.entries(resources)) {
  const table = resource;
  app.get(`/api/${resource}`, auth, asyncRoute(async (req, res) => { const q = await pool.query(`SELECT * FROM ${table} WHERE instituicao_id=$1 ORDER BY criado_em DESC NULLS LAST`, [req.user.instituicao_id]); res.json(q.rows); }));
  app.post(`/api/${resource}`, auth, soAdminContratos(resource), asyncRoute(async (req, res) => { const data = z.record(z.any()).parse(req.body); for (const f of meta.required) if (data[f] === undefined || data[f] === null || data[f] === '') return res.status(400).json({ erro: `Campo obrigatório: ${f}` }); { const erroLim = validarLimites(resource, data); if (erroLim) return res.status(400).json({ erro: erroLim }); } if (resource === 'equipamentos') { const erroEq = validarEquipamento(data) || await validarContratoDaInstituicao(data, req); if (erroEq) return res.status(400).json({ erro: erroEq }); } if (resource === 'historico') { const e = await pool.query('SELECT 1 FROM equipamentos WHERE id=$1 AND instituicao_id=$2', [data.equipamento_id, req.user.instituicao_id]); if (!e.rowCount) return res.status(400).json({ erro: 'Equipamento não pertence a esta instituição.' }); } const keys = meta.fields.filter(k => data[k] !== undefined); const values = keys.map(k => k === 'monitores' && Array.isArray(data[k]) ? JSON.stringify(data[k]) : data[k]); const cols = ['id', 'instituicao_id', ...keys]; const clientId = typeof data.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.id) ? data.id : randomUUID(); const vals = [clientId, req.user.instituicao_id, ...values]; const placeholders = vals.map((_, i) => `$${i + 1}`); const q = await pool.query(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${placeholders.join(',')}) ON CONFLICT (id) DO NOTHING RETURNING *`, vals); if (q.rowCount) { res.status(201).json(q.rows[0]); return; } const existente = await pool.query(`SELECT * FROM ${table} WHERE id=$1 AND instituicao_id=$2`, [clientId, req.user.instituicao_id]); if (!existente.rowCount) return res.status(409).json({ erro: 'Identificador já utilizado por outro registro.' }); res.status(200).json(existente.rows[0]); }));
  app.patch(`/api/${resource}/:id`, auth, soAdminContratos(resource), asyncRoute(async (req, res) => { if (resource === 'historico') return res.status(405).json({ erro: 'Histórico é imutável; registre um novo evento.' }); const data = z.record(z.any()).parse(req.body); { const erroLim = validarLimites(resource, data); if (erroLim) return res.status(400).json({ erro: erroLim }); } if (resource === 'equipamentos') { const atualEq = await pool.query('SELECT * FROM equipamentos WHERE id=$1 AND instituicao_id=$2', [req.params.id, req.user.instituicao_id]); if (!atualEq.rowCount) return res.status(404).json({ erro: 'Registro não encontrado.' }); const edicaoDoFormulario = data.tipo !== undefined || data.contrato_id !== undefined; const mesclado = { ...atualEq.rows[0], ...data }; const erroEq = validarEquipamento(mesclado, atualEq.rows[0], edicaoDoFormulario) || (edicaoDoFormulario ? await validarContratoDaInstituicao(mesclado, req) : null); if (erroEq) return res.status(400).json({ erro: erroEq }); } const keys = meta.fields.filter(k => data[k] !== undefined); if (!keys.length) return res.status(400).json({ erro: 'Nenhum campo válido enviado.' }); const values = keys.map(k => k === 'monitores' && Array.isArray(data[k]) ? JSON.stringify(data[k]) : data[k]); const sets = keys.map((k, i) => `${k}=$${i + 1}`); values.push(req.params.id, req.user.instituicao_id); const q = await pool.query(`UPDATE ${table} SET ${sets.join(',')}, atualizado_em=now() WHERE id=$${values.length - 1} AND instituicao_id=$${values.length} RETURNING *`, values); if (!q.rowCount) return res.status(404).json({ erro: 'Registro não encontrado.' }); res.json(q.rows[0]); }));
  app.delete(`/api/${resource}/:id`, auth, admin, asyncRoute(async (req, res) => { if (resource === 'historico') return res.status(405).json({ erro: 'O histórico é imutável; registre um novo evento.' }); const q = await pool.query(`DELETE FROM ${table} WHERE id=$1 AND instituicao_id=$2 RETURNING id`, [req.params.id, req.user.instituicao_id]); if (!q.rowCount) return res.status(404).json({ erro: 'Registro não encontrado.' }); res.status(204).end(); }));
}
app.get('/api/equipe', auth, asyncRoute(async (req, res) => { if (req.user.instituicao_tipo !== 'profissional') return res.status(400).json({ erro: 'Recurso disponível apenas para contas empresariais.' }); const q = await pool.query('SELECT id,nome,email,papel,ativo,criado_em FROM usuarios WHERE instituicao_id=$1 ORDER BY CASE papel WHEN \'admin\' THEN 0 ELSE 1 END,nome', [req.user.instituicao_id]); res.json(q.rows); }));
app.delete('/api/equipe/:id', auth, admin, asyncRoute(async (req, res) => {
  if (req.params.id === req.user.id) return res.status(400).json({ erro: 'O administrador não pode remover a própria conta por esta tela.' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const membro = await client.query("SELECT id,nome FROM usuarios WHERE id=$1 AND instituicao_id=$2 AND papel='membro' FOR UPDATE", [req.params.id, req.user.instituicao_id]);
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
    const found = await client.query("SELECT id,nome,tipo,limite_usuarios,codigo_convite FROM instituicoes WHERE codigo_convite=$1 AND tipo='profissional' FOR UPDATE", [input.codigo.toUpperCase()]);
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
app.use((err, req, res, _next) => { if (err instanceof z.ZodError) { const sen = err.issues.find(i => ['senha', 'novaSenha', 'senhaAtual', 'codigo', 'email'].includes(String(i.path[0]))); if (sen) return res.status(400).json({ erro: sen.message, detalhes: err.issues.map(i => ({ campo: i.path.join('.'), mensagem: i.message })) }); } if (err instanceof z.ZodError) return res.status(400).json({ erro: 'Dados inválidos.', detalhes: err.issues.map(i => ({ campo: i.path.join('.'), mensagem: i.message })) }); if (err.code === '23505') return res.status(409).json({ erro: 'Já existe um registro com esses dados únicos.' }); if (err.code === '23503') return res.status(400).json({ erro: 'Uma referência relacionada não existe ou pertence a outra instituição.' }); console.error('API error', err); res.status(500).json({ erro: 'Erro interno. Consulte os logs do servidor.' }); });
app.listen(port, () => console.log(`TechTag API ouvindo na porta ${port}`));
