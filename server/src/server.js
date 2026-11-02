import bcrypt from 'bcryptjs';
import cors from 'cors';
import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import jwt from 'jsonwebtoken';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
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
`);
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
    const q = await pool.query('SELECT u.id,u.nome,u.email,u.papel,u.instituicao_id,u.ativo,i.nome AS instituicao_nome,i.tipo AS instituicao_tipo,i.limite_usuarios,i.codigo_convite FROM usuarios u JOIN instituicoes i ON i.id=u.instituicao_id WHERE u.id=$1', [payload.sub]);
    if (!q.rowCount || !q.rows[0].ativo) return res.status(401).json({ erro: 'Sessão inválida ou usuário inativo.' });
    req.user = q.rows[0]; next();
  } catch { return res.status(401).json({ erro: 'Token inválido ou expirado.' }); }
});
const admin = (req, res, next) => req.user?.papel === 'admin' ? next() : res.status(403).json({ erro: 'Apenas administradores podem realizar esta ação.' });
const registerSchema = z.object({ nome: z.string().trim().min(2).max(120), email: z.string().trim().email().max(254), senha: z.string().min(8).max(128), tipo: z.enum(['individual', 'profissional']).default('individual'), nomeInstituicao: z.string().trim().max(160).optional(), codigoConvite: z.string().trim().max(32).optional() });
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
  const q = await pool.query('SELECT u.id,u.nome,u.email,u.papel,u.instituicao_id,u.ativo,u.senha_hash,i.nome AS instituicao_nome,i.tipo AS instituicao_tipo,i.limite_usuarios,i.codigo_convite FROM usuarios u JOIN instituicoes i ON i.id=u.instituicao_id WHERE u.email=$1', [input.email.trim().toLowerCase()]);
  const user = q.rows[0]; if (!user || !user.ativo || !(await bcrypt.compare(input.senha, user.senha_hash))) return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
  const { senha_hash, ...publicUser } = user; res.json({ token: tokenFor(user), usuario: { id: user.id, nome: user.nome, email: user.email, papel: user.papel }, instituicao: { id: user.instituicao_id, nome: user.instituicao_nome, tipo: user.instituicao_tipo, limite_usuarios: user.limite_usuarios, codigo_convite: user.codigo_convite } });
}));
app.get('/api/auth/me', auth, (req, res) => { const u = req.user; res.json({ usuario: { id: u.id, nome: u.nome, email: u.email, papel: u.papel }, instituicao: { id: u.instituicao_id, nome: u.instituicao_nome, tipo: u.instituicao_tipo, limite_usuarios: u.limite_usuarios, codigo_convite: u.codigo_convite } }); });
app.patch('/api/auth/me', auth, asyncRoute(async (req, res) => { const input = z.object({ nome: z.string().trim().min(2).max(120), email: z.string().trim().email().max(254) }).parse(req.body); const q = await pool.query('UPDATE usuarios SET nome=$1,email=$2 WHERE id=$3 RETURNING id,nome,email,papel', [input.nome, input.email.toLowerCase(), req.user.id]); res.json({ usuario: q.rows[0] }); }));

app.post('/api/auth/change-password', auth, asyncRoute(async (req, res) => {
  const input = z.object({ senhaAtual: z.string().min(1).max(128), novaSenha: z.string().min(8).max(128) }).parse(req.body);
  const atual = await pool.query('SELECT senha_hash FROM usuarios WHERE id=$1 AND ativo=true', [req.user.id]);
  if (!atual.rowCount || !(await bcrypt.compare(input.senhaAtual, atual.rows[0].senha_hash))) {
    return res.status(400).json({ erro: 'A senha atual está incorreta.' });
  }
  await pool.query('UPDATE usuarios SET senha_hash=$1, atualizado_em=now() WHERE id=$2', [await bcrypt.hash(input.novaSenha, 12), req.user.id]);
  res.json({ ok: true, mensagem: 'Senha alterada com sucesso.' });
}));

app.post('/api/auth/forgot-password', asyncRoute(async (req, res) => {
  const input = z.object({ email: z.string().trim().email().max(254) }).parse(req.body);
  if (!process.env.RESEND_API_KEY || process.env.RESEND_API_KEY.includes('change_me') || process.env.RESEND_API_KEY.includes('CHANGE_ME') || !process.env.EMAIL_FROM || process.env.EMAIL_FROM.includes('seu-dominio-verificado.com')) {
    return res.status(503).json({ erro: 'Recuperação por e-mail ainda não está configurada no servidor. Configure RESEND_API_KEY e EMAIL_FROM.' });
  }
  const email = input.email.toLowerCase();
  const user = await pool.query('SELECT id FROM usuarios WHERE email=$1 AND ativo=true', [email]);
  // Resposta genérica para não revelar se um e-mail está cadastrado.
  if (!user.rowCount) return res.json({ ok: true, mensagem: 'Se a conta existir, o código será enviado.' });
  const codigo = String(randomBytes(4).readUInt32BE(0) % 1000000).padStart(6, '0');
  const codigoHash = createHash('sha256').update(codigo).digest('hex');
  await pool.query('DELETE FROM recuperacao_senhas WHERE email=$1', [email]);
  await pool.query(
    "INSERT INTO recuperacao_senhas(email,codigo_hash,expira_em) VALUES($1,$2,now() + interval '15 minutes')",
    [email, codigoHash],
  );
  const envio = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [email],
      subject: 'Código de recuperação da senha do TechTag',
      text: `Seu código para redefinir a senha do TechTag é ${codigo}. Ele expira em 15 minutos. Se você não solicitou esta alteração, ignore este e-mail.`,
    }),
  });
  if (!envio.ok) {
    await pool.query('DELETE FROM recuperacao_senhas WHERE email=$1', [email]);
    console.error('Falha no envio de e-mail de recuperação:', envio.status);
    return res.status(503).json({ erro: 'Não foi possível enviar o e-mail de recuperação. Tente novamente mais tarde.' });
  }
  res.json({ ok: true, mensagem: 'Se a conta existir, o código será enviado.' });
}));

app.post('/api/auth/reset-password', asyncRoute(async (req, res) => {
  const input = z.object({
    email: z.string().trim().email().max(254),
    codigo: z.string().regex(/^\d{6}$/),
    novaSenha: z.string().min(8).max(128),
  }).parse(req.body);
  const email = input.email.toLowerCase();
  const codigoHash = createHash('sha256').update(input.codigo).digest('hex');
  const token = await pool.query(
    'SELECT id FROM recuperacao_senhas WHERE email=$1 AND codigo_hash=$2 AND expira_em > now() ORDER BY criado_em DESC LIMIT 1',
    [email, codigoHash],
  );
  if (!token.rowCount) return res.status(400).json({ erro: 'Código inválido ou expirado. Solicite outro código.' });
  const atualizado = await pool.query(
    'UPDATE usuarios SET senha_hash=$1, atualizado_em=now() WHERE email=$2 AND ativo=true RETURNING id',
    [await bcrypt.hash(input.novaSenha, 12), email],
  );
  await pool.query('DELETE FROM recuperacao_senhas WHERE email=$1', [email]);
  if (!atualizado.rowCount) return res.status(400).json({ erro: 'Não foi possível redefinir a senha. Solicite outro código.' });
  res.json({ ok: true, mensagem: 'Senha redefinida com sucesso.' });
}));
const resources = {
  equipamentos: {
    fields: [
      'hostname',
      'patrimonio',
      'marca',
      'modelo',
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
  app.post(`/api/${resource}`, auth, asyncRoute(async (req, res) => { const data = z.record(z.any()).parse(req.body); for (const f of meta.required) if (data[f] === undefined || data[f] === null || data[f] === '') return res.status(400).json({ erro: `Campo obrigatório: ${f}` }); if (resource === 'historico') { const e = await pool.query('SELECT 1 FROM equipamentos WHERE id=$1 AND instituicao_id=$2', [data.equipamento_id, req.user.instituicao_id]); if (!e.rowCount) return res.status(400).json({ erro: 'Equipamento não pertence a esta instituição.' }); } const keys = meta.fields.filter(k => data[k] !== undefined); const values = keys.map(k => k === 'monitores' && Array.isArray(data[k]) ? JSON.stringify(data[k]) : data[k]); const cols = ['id', 'instituicao_id', ...keys]; const clientId = typeof data.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.id) ? data.id : randomUUID(); const vals = [clientId, req.user.instituicao_id, ...values]; const placeholders = vals.map((_, i) => `$${i + 1}`); const q = await pool.query(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${placeholders.join(',')}) ON CONFLICT (id) DO NOTHING RETURNING *`, vals); if (q.rowCount) { res.status(201).json(q.rows[0]); return; } const existente = await pool.query(`SELECT * FROM ${table} WHERE id=$1 AND instituicao_id=$2`, [clientId, req.user.instituicao_id]); if (!existente.rowCount) return res.status(409).json({ erro: 'Identificador já utilizado por outro registro.' }); res.status(200).json(existente.rows[0]); }));
  app.patch(`/api/${resource}/:id`, auth, asyncRoute(async (req, res) => { if (resource === 'historico') return res.status(405).json({ erro: 'Histórico é imutável; registre um novo evento.' }); const data = z.record(z.any()).parse(req.body); const keys = meta.fields.filter(k => data[k] !== undefined); if (!keys.length) return res.status(400).json({ erro: 'Nenhum campo válido enviado.' }); const values = keys.map(k => k === 'monitores' && Array.isArray(data[k]) ? JSON.stringify(data[k]) : data[k]); const sets = keys.map((k, i) => `${k}=$${i + 1}`); values.push(req.params.id, req.user.instituicao_id); const q = await pool.query(`UPDATE ${table} SET ${sets.join(',')}, atualizado_em=now() WHERE id=$${values.length - 1} AND instituicao_id=$${values.length} RETURNING *`, values); if (!q.rowCount) return res.status(404).json({ erro: 'Registro não encontrado.' }); res.json(q.rows[0]); }));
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
app.use((err, req, res, _next) => { if (err instanceof z.ZodError) return res.status(400).json({ erro: 'Dados inválidos.', detalhes: err.issues.map(i => ({ campo: i.path.join('.'), mensagem: i.message })) }); if (err.code === '23505') return res.status(409).json({ erro: 'Já existe um registro com esses dados únicos.' }); if (err.code === '23503') return res.status(400).json({ erro: 'Uma referência relacionada não existe ou pertence a outra instituição.' }); console.error('API error', err); res.status(500).json({ erro: 'Erro interno. Consulte os logs do servidor.' }); });
app.listen(port, () => console.log(`TechTag API ouvindo na porta ${port}`));
