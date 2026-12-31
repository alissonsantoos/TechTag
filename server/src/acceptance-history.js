// Contract records are immutable snapshots. Scope every read to the current institution,
// never to a client-supplied institution or the current version of the policy.
import {z} from 'zod';
export function installAcceptanceHistory(app,pool,auth,wrap){
 const admin=(req,res,next)=>req.user.papel==='admin'?next():res.status(403).json({erro:'Somente administradores podem consultar aceites contratuais.'});
 const fields='id,instituicao_id,usuario_id,ambiente,plano_codigo,valor_centavos,versao,documento_hash,aceito_em';
 app.get('/api/saas/aceites',auth,admin,wrap(async(req,res)=>{
  const offset=z.coerce.number().int().min(0).max(100000).default(0).parse(req.query.offset);
  const {rows}=await pool.query('SELECT '+fields+' FROM saas_aceites WHERE instituicao_id=$1 ORDER BY aceito_em DESC,id DESC LIMIT 26 OFFSET $2',[req.user.instituicao_id,offset]);
  res.set('Cache-Control','no-store').json({itens:rows.slice(0,25),mais:rows.length>25});
 }));
 app.get('/api/saas/aceites/:id',auth,admin,wrap(async(req,res)=>{
  const id=z.string().uuid().parse(req.params.id);
  const {rows}=await pool.query('SELECT '+fields+',documento FROM saas_aceites WHERE instituicao_id=$1 AND id=$2',[req.user.instituicao_id,id]);
  res.set('Cache-Control','no-store');
  if(!rows.length)return res.status(404).json({erro:'Aceite não encontrado.'});
  res.json(rows[0]);
 }));
}
