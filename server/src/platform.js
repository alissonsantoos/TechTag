import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {billingConfig,billingMode} from './billing-policy.js';
import {reconcile} from './recurring-billing.js';
import {confirm,sandboxStatus} from './checkout.js';
import {installFinancialDashboard} from './platform-finance.js';
export function platformAllowed(user, configured=process.env.SUPER_ADMIN_USER_ID){return typeof configured==='string' && !!configured.trim() && user?.id===configured.trim().toLowerCase() && user.ativo===true;}
export function installPlatform(app,pool,auth,wrap){
 const guard=(req,res,next)=>platformAllowed(req.user)?next():res.status(403).json({erro:'Acesso exclusivo da administração da plataforma.'});
 app.get('/api/platform/access',auth,(req,res)=>res.set('Cache-Control','no-store').json({allowed:platformAllowed(req.user)}));
 // Owner routes deliberately bypass customer subscriptions, but never auth or the exact owner guard.
 const noStore=(_req,res,next)=>{res.set('Cache-Control','no-store');next()};
 installFinancialDashboard(app,pool,auth,guard,noStore,wrap); 
 app.get('/api/platform/resumo',auth,guard,noStore,wrap(async(req,res)=>{
  const summary=(await pool.query(`SELECT 
  (SELECT count(*)::int FROM instituicoes) AS instituicoes,
  (SELECT count(*)::int FROM usuarios) AS usuarios,
  (SELECT count(*)::int FROM usuarios WHERE ativo AND excluido_em IS NULL) AS usuarios_ativos,
  (SELECT count(*)::int FROM usuarios WHERE NOT ativo AND excluido_em IS NULL) AS bloqueados,
  (SELECT count(*)::int FROM usuarios WHERE excluido_em IS NOT NULL) AS arquivados,
  (SELECT count(*)::int FROM equipamentos WHERE excluido_em IS NULL) AS equipamentos,
  (SELECT count(*)::int FROM assinaturas WHERE status='ativa' AND (expira_em IS NULL OR expira_em>now())) AS assinaturas_ativas,
  (SELECT count(*)::int FROM assinaturas WHERE status='avaliacao' AND expira_em>now()) AS avaliacoes,
  (SELECT count(*)::int FROM assinaturas WHERE plano_codigo='pendente') AS pendentes,
  (SELECT count(*)::int FROM assinaturas WHERE expira_em<=now() AND status IN ('ativa','avaliacao')) AS vencidas`)).rows[0];
  const planos=(await pool.query("SELECT p.codigo,p.nome,count(a.instituicao_id)::int AS total FROM planos p LEFT JOIN assinaturas a ON a.plano_codigo=p.codigo GROUP BY p.codigo,p.nome ORDER BY p.codigo")).rows;
  res.json({...summary,planos});
 }));
 app.patch('/api/platform/instituicoes/:id',auth,guard,noStore,wrap(async(req,res)=>{
  const id=z.string().uuid().parse(req.params.id);
  const {nome}=z.object({nome:z.string().trim().min(2).max(150)}).strict().parse(req.body);
  const c=await pool.connect();
  try{await c.query('BEGIN');const old=(await c.query('SELECT id,nome,tipo FROM instituicoes WHERE id=$1 FOR UPDATE',[id])).rows[0];
  if(!old){await c.query('ROLLBACK');return res.status(404).json({erro:'Instituição não encontrada.'});}
  const updated=(await c.query('UPDATE instituicoes SET nome=$2,atualizado_em=now() WHERE id=$1 RETURNING id,nome,tipo',[id,nome])).rows[0];
  await c.query('INSERT INTO saas_auditoria(actor_id,instituicao_id,antes,depois) VALUES($1,$2,$3,$4)',[req.user.id,id,JSON.stringify(old),JSON.stringify({...updated,acao:'instituicao'})]);await c.query('COMMIT');res.json(updated);
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }));
 const userFields='id,instituicao_id,nome,email,papel,ativo,excluido_em,criado_em';
 app.get('/api/platform/usuarios',auth,guard,wrap(async(req,res)=>{
  const input=z.object({q:z.string().trim().max(150).default(''),status:z.enum(['todos','ativos','bloqueados','arquivados']).default('todos'),offset:z.coerce.number().int().min(0).max(100000).default(0)}).parse(req.query);
  const rows=(await pool.query(`SELECT u.id,u.instituicao_id,u.nome,u.email,u.papel,u.ativo,u.excluido_em,u.criado_em,i.nome AS instituicao,a.plano_codigo,a.status AS assinatura_status,(u.id::text=$4) AS proprietario FROM usuarios u JOIN instituicoes i ON i.id=u.instituicao_id LEFT JOIN assinaturas a ON a.instituicao_id=i.id WHERE ($1='' OR strpos(lower(u.nome||' '||u.email||' '||i.nome),lower($1))>0) AND ($2='todos' OR ($2='ativos' AND u.ativo AND u.excluido_em IS NULL) OR ($2='bloqueados' AND NOT u.ativo AND u.excluido_em IS NULL) OR ($2='arquivados' AND u.excluido_em IS NOT NULL)) ORDER BY u.nome,u.id LIMIT 51 OFFSET $3`,[input.q,input.status,input.offset,req.user.id])).rows;
  res.set('Cache-Control','no-store').json({itens:rows.slice(0,50),mais:rows.length>50});
 }));
 app.patch('/api/platform/usuarios/:id',auth,guard,wrap(async(req,res)=>{
  const id=z.string().uuid().parse(req.params.id);
  const input=z.discriminatedUnion('acao',[
   z.object({acao:z.literal('editar'),nome:z.string().trim().min(2).max(120),email:z.string().trim().email().max(254),papel:z.enum(['admin','membro'])}).strict(),
   ...['bloquear','reativar','arquivar','restaurar'].map(acao=>z.object({acao:z.literal(acao)}).strict())
  ]).parse(req.body);
  if(id===req.user.id)return res.status(409).json({erro:'A conta proprietária está protegida.'});
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   const scope=(await c.query('SELECT instituicao_id FROM usuarios WHERE id=$1',[id])).rows[0];
   if(!scope){await c.query('ROLLBACK');return res.status(404).json({erro:'Usuário não encontrado.'});}
   await c.query('SELECT id FROM instituicoes WHERE id=$1 FOR UPDATE',[scope.instituicao_id]);
   const old=(await c.query('SELECT '+userFields+' FROM usuarios WHERE id=$1 FOR UPDATE',[id])).rows[0];
   async function reject(message){await c.query('ROLLBACK');return res.status(409).json({erro:message});}
   if(!old||old.instituicao_id!==scope.instituicao_id)return reject('A instituição mudou. Atualize a lista.');
   if(old.excluido_em&&input.acao!=='restaurar')return reject('Restaure o usuário arquivado primeiro.');
   if(input.acao==='restaurar'&&!old.excluido_em)return reject('Este usuário não está arquivado.');
   const next={...old};
   if(input.acao==='editar'){next.nome=input.nome;next.email=input.email.toLowerCase();next.papel=input.papel;}
   else if(input.acao==='bloquear'){next.ativo=false;}
   else if(input.acao==='arquivar'){next.ativo=false;next.excluido_em=new Date();}
   else if(input.acao==='reativar'){next.ativo=true;}
   else {next.excluido_em=null;next.ativo=false;}
   if(old.ativo&&old.papel==='admin'&&(!next.ativo||next.papel!=='admin')){
    const other=(await c.query("SELECT count(*) FILTER (WHERE ativo AND id<>$2)::int AS ativos,count(*) FILTER (WHERE ativo AND papel='admin' AND id<>$2)::int AS admins FROM usuarios WHERE instituicao_id=$1",[old.instituicao_id,id])).rows[0];
    const open=(await c.query("SELECT 1 FROM saas_recorrencias WHERE instituicao_id=$1 AND status<>'cancelada' UNION ALL SELECT 1 FROM saas_checkout WHERE instituicao_id=$1 LIMIT 1",[old.instituicao_id])).rowCount;
    if(!other.admins&&(other.ativos||open||next.ativo))return reject('Mantenha outro administrador ativo na instituição antes desta alteração.');
   }
   if(next.ativo&&!old.ativo&&next.papel!=='admin'){
    const admins=(await c.query("SELECT 1 FROM usuarios WHERE instituicao_id=$1 AND ativo AND papel='admin' LIMIT 1",[old.instituicao_id])).rowCount;
    if(!admins)return reject('Reative primeiro um administrador da instituição.');
   }
   const changed=old.email!==next.email||old.ativo!==next.ativo||old.papel!==next.papel;
   const updated=(await c.query('UPDATE usuarios SET nome=$2,email=$3,papel=$4,ativo=$5,excluido_em=$6,atualizado_em=now(),senha_alterada_em=CASE WHEN $7 THEN now() ELSE senha_alterada_em END WHERE id=$1 RETURNING '+userFields,[id,next.nome,next.email,next.papel,next.ativo,next.excluido_em,changed])).rows[0];
   if(changed)await c.query('DELETE FROM recuperacao_senhas WHERE email=$1 OR email=$2',[old.email,next.email]);
   await c.query('INSERT INTO platform_usuario_auditoria(actor_id,usuario_id,instituicao_id,acao,antes,depois) VALUES($1,$2,$3,$4,$5,$6)',[req.user.id,id,old.instituicao_id,input.acao,JSON.stringify(old),JSON.stringify(updated)]);
   await c.query('COMMIT');res.set('Cache-Control','no-store').json({ok:true});
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }));
 app.get('/api/platform/auditoria',auth,guard,wrap(async(req,res)=>{
  const rows=(await pool.query(`SELECT 'usuario-'||a.id AS id,a.actor_id,a.usuario_id,a.instituicao_id,i.nome AS instituicao,a.acao,a.antes,a.depois,a.criado_em FROM platform_usuario_auditoria a LEFT JOIN instituicoes i ON i.id=a.instituicao_id UNION ALL SELECT 'assinatura-'||a.id,a.actor_id,NULL,a.instituicao_id,i.nome,COALESCE(a.depois->>'acao','assinatura'),a.antes,a.depois,a.criado_em FROM saas_auditoria a LEFT JOIN instituicoes i ON i.id=a.instituicao_id ORDER BY criado_em DESC LIMIT 100`)).rows;
  res.set('Cache-Control','no-store').json(rows);
 }));
 app.get('/api/platform/instituicoes',auth,guard,wrap(async(req,res)=>{
  res.set('Cache-Control','no-store').json((await pool.query(`SELECT i.id,i.nome,i.tipo,i.criado_em,a.plano_codigo,a.status,a.expira_em,p.nome AS plano_nome,p.preco_centavos,p.limite_usuarios,p.limite_equipamentos,(EXISTS(SELECT 1 FROM saas_recorrencias r WHERE r.instituicao_id=i.id AND r.status<>'cancelada') OR EXISTS(SELECT 1 FROM saas_checkout c WHERE c.instituicao_id=i.id)) AS cobranca_aberta,(SELECT plano_codigo FROM saas_solicitacoes s WHERE s.instituicao_id=i.id AND s.status='pendente') AS solicitado,(SELECT count(*)::int FROM usuarios u WHERE u.instituicao_id=i.id AND u.ativo) usuarios,(SELECT count(*)::int FROM equipamentos e WHERE e.instituicao_id=i.id AND e.excluido_em IS NULL) equipamentos FROM instituicoes i JOIN assinaturas a ON a.instituicao_id=i.id JOIN planos p ON p.codigo=a.plano_codigo ORDER BY i.nome,i.id`)).rows);
 }));
 app.get('/api/platform/recorrencias',auth,guard,wrap(async(req,res)=>{
  const rows=(await pool.query(`SELECT r.id,r.instituicao_id,i.nome AS instituicao,r.ambiente,r.plano_codigo,r.valor_centavos,r.status,r.subscription_id,r.periodo_pago_ate,r.criado_em,a.versao,a.documento_hash,a.aceito_em,(SELECT coalesce(sum(p.valor_centavos),0)::int FROM saas_recorrencia_pagamentos p WHERE p.recorrencia_id=r.id AND p.status IN ('RECEIVED','CONFIRMED')) AS recebido_centavos FROM saas_recorrencias r JOIN instituicoes i ON i.id=r.instituicao_id JOIN saas_aceites a ON a.id=r.aceite_id ORDER BY r.criado_em DESC LIMIT 300`)).rows;
  const c=billingConfig();res.set('Cache-Control','no-store').json(rows.map(r=>({...r,gerenciavel:c.configured&&r.ambiente===c.mode&&r.status!=='cancelada'})));
 }));
 app.get('/api/platform/cobrancas-pendentes',auth,guard,noStore,wrap(async(req,res)=>{
  const rows=(await pool.query("SELECT s.referencia AS id,s.instituicao_id,i.nome AS instituicao,s.plano_codigo,s.valor_centavos,s.pagamento_id,s.criado_em FROM saas_checkout s JOIN instituicoes i ON i.id=s.instituicao_id ORDER BY s.criado_em DESC LIMIT 300")).rows;
  res.json(rows.map(r=>({...r,gerenciavel:billingMode()==='sandbox'&&sandboxStatus().configurado})));
 }));
 const actionInput=z.object({acao:z.enum(['verificar','cancelar'])}).strict();
 // Explicit owner action on a selected provider record; never switch environment or target another recurrence.
 app.post('/api/platform/recorrencias/:id/acao',auth,guard,noStore,wrap(async(req,res)=>{
  const id=z.string().uuid().parse(req.params.id),input=actionInput.parse(req.body);
  const row=(await pool.query('SELECT id,instituicao_id,ambiente,status FROM saas_recorrencias WHERE id=$1',[id])).rows[0];
  if(!row)return res.status(404).json({erro:'Recorrência não encontrada.'});
  const cfg=billingConfig();
  if(!cfg.configured||row.ambiente!==cfg.mode||row.status==='cancelada')return res.status(409).json({erro:'Integração indisponível para esta recorrência ou ambiente diferente do configurado.'});
  let result;try{result=await reconcile(pool,row.instituicao_id,undefined,input.acao==='cancelar',id)}catch(e){if(e.status)return res.status(e.status).json({erro:e.message});throw e;}
  await pool.query('INSERT INTO saas_auditoria(actor_id,instituicao_id,antes,depois) VALUES($1,$2,$3,$4)',[req.user.id,row.instituicao_id,JSON.stringify(row),JSON.stringify({acao:'cobranca_'+input.acao,referencia:id,liberada:!!result.liberada,ativa:!!result.ativa,status:result.status||null})]);
  res.json(result);
 }));
 app.post('/api/platform/cobrancas-pendentes/:id/acao',auth,guard,noStore,wrap(async(req,res)=>{
  const id=z.string().uuid().parse(req.params.id),input=actionInput.parse(req.body);
  const row=(await pool.query('SELECT referencia,instituicao_id,plano_codigo FROM saas_checkout WHERE referencia=$1',[id])).rows[0];
  if(!row)return res.status(404).json({erro:'Cobrança não encontrada.'});
  if(billingMode()!=='sandbox'||!sandboxStatus().configurado)return res.status(409).json({erro:'A integração Sandbox precisa estar disponível.'});
  const result=await confirm(pool,row.instituicao_id,undefined,input.acao==='cancelar',id);
  await pool.query('INSERT INTO saas_auditoria(actor_id,instituicao_id,antes,depois) VALUES($1,$2,$3,$4)',[req.user.id,row.instituicao_id,JSON.stringify(row),JSON.stringify({acao:'cobranca_'+input.acao,referencia:id,liberada:!!result.liberada,ativa:!!result.ativa})]);
  res.status(result.erro?409:200).json(result);
 }));
 app.get('/api/platform/aceites',auth,guard,wrap(async(req,res)=>{
  res.json((await pool.query(`SELECT a.id,i.nome AS instituicao,a.ambiente,a.plano_codigo,a.valor_centavos,a.versao,a.documento_hash,a.aceito_em FROM saas_aceites a JOIN instituicoes i ON i.id=a.instituicao_id ORDER BY a.aceito_em DESC LIMIT 300`)).rows);
 }));
 app.get('/api/platform/aceites/:id',auth,guard,wrap(async(req,res)=>{
  const id=z.string().uuid().parse(req.params.id);
  const a=(await pool.query('SELECT a.*,i.nome AS instituicao FROM saas_aceites a JOIN instituicoes i ON i.id=a.instituicao_id WHERE a.id=$1',[id])).rows[0];
  if(!a)return res.status(404).json({erro:'Aceite não encontrado.'});
  res.json(a);
 }));
 app.patch('/api/platform/instituicoes/:id/assinatura',auth,guard,wrap(async(req,res)=>{
  const id=z.string().uuid().parse(req.params.id);
  const input=z.object({plano_codigo:z.enum(['free','individual','professional','enterprise','legado']),status:z.enum(['ativa','avaliacao','suspensa','cancelada']),expira_em:z.string().datetime().nullable()}).strict().parse(req.body);
  if(input.status==='avaliacao'&&!input.expira_em)return res.status(400).json({erro:'Informe o vencimento da avaliação.'});
  const c=await pool.connect();try{await c.query('BEGIN');const inst=(await c.query('SELECT tipo FROM instituicoes WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!inst){await c.query('ROLLBACK');return res.status(404).json({erro:'Instituição não encontrada.'});}
  if((await c.query("SELECT 1 FROM saas_recorrencias WHERE instituicao_id=$1 AND status<>'cancelada' UNION ALL SELECT 1 FROM saas_checkout WHERE instituicao_id=$1 LIMIT 1",[id])).rowCount){await c.query('ROLLBACK');return res.status(409).json({erro:'Existe uma recorrência aberta. Concilie ou encerre a renovação no fluxo de cobrança antes de alterar manualmente.'});}
  const p=(await c.query('SELECT * FROM planos WHERE codigo=$1',[input.plano_codigo])).rows[0];
  const uso=(await c.query('SELECT (SELECT count(*) FROM usuarios WHERE instituicao_id=$1 AND ativo) usuarios,(SELECT count(*) FROM equipamentos WHERE instituicao_id=$1 AND excluido_em IS NULL) equipamentos',[id])).rows[0];
  if((p.limite_usuarios!==null&&Number(uso.usuarios)>p.limite_usuarios)||(p.limite_equipamentos!==null&&Number(uso.equipamentos)>p.limite_equipamentos)){await c.query('ROLLBACK');return res.status(409).json({erro:'O consumo atual excede o plano escolhido.'});}
  if(input.plano_codigo!=='legado') await c.query("UPDATE instituicoes SET tipo=$2,limite_usuarios=$3,codigo_convite=CASE WHEN $2='profissional' THEN COALESCE(codigo_convite,$4) ELSE NULL END WHERE id=$1",[id,p.equipe?'profissional':'individual',p.limite_usuarios,randomUUID().replaceAll('-','').slice(0,8).toUpperCase()]);
  const old=(await c.query('SELECT * FROM assinaturas WHERE instituicao_id=$1',[id])).rows[0];
  await c.query('UPDATE assinaturas SET plano_codigo=$2,status=$3,expira_em=$4 WHERE instituicao_id=$1',[id,input.plano_codigo,input.status,input.expira_em]);
  await c.query("UPDATE saas_solicitacoes SET status='encerrada' WHERE instituicao_id=$1 AND plano_codigo=$2 AND status='pendente'",[id,input.plano_codigo]);
  await c.query('INSERT INTO saas_auditoria(actor_id,instituicao_id,antes,depois) VALUES($1,$2,$3,$4)',[req.user.id,id,JSON.stringify(old),JSON.stringify(input)]);await c.query('COMMIT');res.json({ok:true});
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }));
}
