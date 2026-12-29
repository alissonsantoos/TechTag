import {randomUUID} from 'node:crypto';
import {z} from 'zod';
export function platformAllowed(user, configured=process.env.SUPER_ADMIN_USER_ID){return !!configured && user?.id===configured && user.ativo===true;}
export function installPlatform(app,pool,auth,wrap){
 const guard=(req,res,next)=>platformAllowed(req.user)?next():res.status(403).json({erro:'Acesso exclusivo da administração da plataforma.'});
 app.get('/api/platform/access',auth,(req,res)=>res.json({allowed:platformAllowed(req.user)}));
 app.get('/api/platform/instituicoes',auth,guard,wrap(async(req,res)=>{
  res.json((await pool.query(`SELECT i.id,i.nome,i.tipo,a.plano_codigo,a.status,a.expira_em,p.preco_centavos,(SELECT plano_codigo FROM saas_solicitacoes s WHERE s.instituicao_id=i.id AND s.status='pendente') AS solicitado,(SELECT count(*)::int FROM usuarios u WHERE u.instituicao_id=i.id AND u.ativo) usuarios,(SELECT count(*)::int FROM equipamentos e WHERE e.instituicao_id=i.id AND e.excluido_em IS NULL) equipamentos FROM instituicoes i JOIN assinaturas a ON a.instituicao_id=i.id JOIN planos p ON p.codigo=a.plano_codigo ORDER BY i.nome,i.id`)).rows);
 }));
 app.get('/api/platform/recorrencias',auth,guard,wrap(async(req,res)=>{
  res.json((await pool.query(`SELECT r.id,i.nome AS instituicao,r.ambiente,r.plano_codigo,r.valor_centavos,r.status,r.subscription_id,r.periodo_pago_ate,r.criado_em,a.versao,a.documento_hash,a.aceito_em,(SELECT coalesce(sum(p.valor_centavos),0)::int FROM saas_recorrencia_pagamentos p WHERE p.recorrencia_id=r.id AND p.status IN ('RECEIVED','CONFIRMED')) AS recebido_centavos FROM saas_recorrencias r JOIN instituicoes i ON i.id=r.instituicao_id JOIN saas_aceites a ON a.id=r.aceite_id ORDER BY r.criado_em DESC LIMIT 300`)).rows);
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
