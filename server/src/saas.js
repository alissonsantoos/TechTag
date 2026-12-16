import {randomUUID} from 'node:crypto';
export function acessoAtivo(a, agora=Date.now()) {
 return !!a && ['ativa','avaliacao'].includes(a.status) && (a.expira_em==null || new Date(a.expira_em).getTime()>agora);
}
export async function assinatura(db,id){
 const {rows}=await db.query(`SELECT a.status,a.expira_em,p.codigo,p.nome,p.preco_centavos,p.limite_equipamentos,p.limite_usuarios,p.contratos,p.documentos,p.equipe FROM assinaturas a JOIN planos p ON p.codigo=a.plano_codigo WHERE a.instituicao_id=$1`,[id]);
 return rows[0]||null;
}
export function instalarSaas(app,pool,auth,asyncRoute){
 app.get('/api/saas/solicitacao',auth,asyncRoute(async(req,res)=>{
  res.json((await pool.query("SELECT plano_codigo,criado_em FROM saas_solicitacoes WHERE instituicao_id=$1 AND status='pendente'",[req.user.instituicao_id])).rows[0]||null);
 }));
 app.post('/api/saas/solicitacao',auth,(_req,res)=>res.status(410).json({erro:'Use a contratação direta.'}));
 app.get('/api/saas/planos',asyncRoute(async(_req,res)=>{res.json((await pool.query('SELECT * FROM planos WHERE publico ORDER BY preco_centavos')).rows)}));
 app.get('/api/saas/assinatura',auth,asyncRoute(async(req,res)=>{
  const id=req.user.instituicao_id; const a=await assinatura(pool,id);
  const {rows:[uso]}=await pool.query(`SELECT (SELECT count(*)::int FROM equipamentos WHERE instituicao_id=$1 AND excluido_em IS NULL) equipamentos,(SELECT count(*)::int FROM usuarios WHERE instituicao_id=$1 AND ativo) usuarios`,[id]);
  res.json({assinatura:a,ativa:acessoAtivo(a),uso});
 }));
}
