import {randomUUID,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
const endpoint='https://api-sandbox.asaas.com/v3';
async function asaas(path,body){
 if(process.env.ASAAS_SANDBOX_ENABLED!=='true'||!process.env.ASAAS_API_KEY) throw new Error('Configure ASAAS_API_KEY do Sandbox.');
 const r=await fetch(endpoint+path,{method:body?'POST':'GET',headers:{access_token:process.env.ASAAS_API_KEY,'Content-Type':'application/json','User-Agent':'TechTag/0.6.0'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw new Error('Falha na comunicação com Asaas Sandbox.');return r.json();
}
import {paymentMatches} from './payment-validation.js';
export {paymentMatches} from './payment-validation.js';
async function fits(c,id,p){const {rows:[u]}=await c.query('SELECT (SELECT count(*) FROM usuarios WHERE instituicao_id=$1 AND ativo) usuarios,(SELECT count(*) FROM equipamentos WHERE instituicao_id=$1 AND excluido_em IS NULL) equipamentos',[id]);return Number(u.usuarios)<=p.limite_usuarios&&Number(u.equipamentos)<=p.limite_equipamentos;}
async function activate(c,id,p,expiry){
 await c.query("UPDATE instituicoes SET tipo=$2,limite_usuarios=$3,codigo_convite=CASE WHEN $2='profissional' THEN COALESCE(codigo_convite,$4) ELSE NULL END WHERE id=$1",[id,p.equipe?'profissional':'individual',p.limite_usuarios,randomUUID().replaceAll('-','').slice(0,8).toUpperCase()]);
 await c.query("UPDATE assinaturas SET plano_codigo=$2,status='ativa',expira_em=$3 WHERE instituicao_id=$1",[id,p.codigo,expiry]);
 await c.query("UPDATE saas_solicitacoes SET status='encerrada' WHERE instituicao_id=$1 AND status='pendente'",[id]);
}
export async function confirm(pool,id){const c=await pool.connect();try{await c.query('BEGIN');await c.query('SELECT id FROM instituicoes WHERE id=$1 FOR UPDATE',[id]);const q=(await c.query('SELECT s.*,p.codigo,p.equipe,p.limite_usuarios,p.limite_equipamentos,a.status AS assinatura_status,a.plano_codigo AS atual FROM saas_checkout s JOIN planos p ON p.codigo=s.plano_codigo JOIN assinaturas a ON a.instituicao_id=s.instituicao_id WHERE s.instituicao_id=$1',[id])).rows[0];
 if(!q?.pagamento_id){await c.query('COMMIT');return {ativa:false};}const payment=await asaas('/payments/'+encodeURIComponent(q.pagamento_id));if(!paymentMatches(payment,q)){await c.query('COMMIT');return {ativa:false};}if(q.atual!==q.plano_anterior||q.assinatura_status==='cancelada'||(q.assinatura_status==='suspensa'&&q.plano_anterior!=='pendente')||!await fits(c,id,q)){await c.query('COMMIT');return {ativa:false,erro:'Pagamento recebido, mas ativação requer revisão de segurança ou limites. Contate o suporte.'};}
 await activate(c,id,q,new Date(Date.now()+30*86400000));await c.query('INSERT INTO saas_pagamentos(pagamento_id,instituicao_id,plano_codigo,valor_centavos) VALUES($1,$2,$3,$4)',[q.pagamento_id,id,q.codigo,q.valor_centavos]);await c.query('DELETE FROM saas_checkout WHERE instituicao_id=$1',[id]);await c.query('COMMIT');return {ativa:true};}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}
export function installCheckout(app,pool,auth,wrap){
 const admin=(req,res,next)=>req.user.papel==='admin'?next():res.status(403).json({erro:'Apenas o administrador pode contratar.'});
 app.post('/api/saas/checkout',auth,admin,wrap(async(req,res)=>{
 const input=z.object({plano:z.enum(['free','individual','professional','enterprise']),cpfCnpj:z.string().regex(/^\d{11}$|^\d{14}$/).optional()}).parse(req.body);const id=req.user.instituicao_id;
 const c=await pool.connect();let released=false;try{await c.query('BEGIN');await c.query('SELECT id FROM instituicoes WHERE id=$1 FOR UPDATE',[id]);
 const a=(await c.query('SELECT * FROM assinaturas WHERE instituicao_id=$1',[id])).rows[0];if(!a||a.status==='cancelada'||(a.status==='suspensa'&&a.plano_codigo!=='pendente')){await c.query('ROLLBACK');return res.status(403).json({erro:'Assinatura bloqueada pela administração.'});}
 const p=(await c.query('SELECT * FROM planos WHERE codigo=$1 AND publico',[input.plano])).rows[0];if(!p||!await fits(c,id,p)){await c.query('ROLLBACK');return res.status(409).json({erro:'O consumo atual excede os limites do plano.'});}
 const old=(await c.query('SELECT * FROM saas_checkout WHERE instituicao_id=$1',[id])).rows[0];if(old){await c.query('ROLLBACK');return res.status(409).json({erro:'Já existe uma cobrança. Consulte o pagamento existente.'});}
 if(p.codigo==='free'){await activate(c,id,p,null);await c.query('COMMIT');return res.json({ativa:true});}
 if(!input.cpfCnpj||process.env.ASAAS_SANDBOX_ENABLED!=='true'||!process.env.ASAAS_API_KEY){await c.query('ROLLBACK');return res.status(400).json({erro:'Informe CPF/CNPJ e configure a chave Sandbox no servidor.'});}
 const ref=randomUUID();await c.query('INSERT INTO saas_checkout(instituicao_id,plano_codigo,referencia,valor_centavos,plano_anterior) VALUES($1,$2,$3,$4,$5)',[id,p.codigo,ref,p.preco_centavos,a.plano_codigo]);await c.query('COMMIT');c.release();released=true;
 const customer=await asaas('/customers',{name:req.user.nome,email:req.user.email,cpfCnpj:input.cpfCnpj});const payment=await asaas('/payments',{customer:customer.id,billingType:'UNDEFINED',value:p.preco_centavos/100,dueDate:new Date(Date.now()+86400000).toISOString().slice(0,10),externalReference:ref,description:'TechTag Sandbox - '+p.nome});
 await pool.query('UPDATE saas_checkout SET pagamento_id=$2,url=$3 WHERE instituicao_id=$1 AND referencia=$4',[id,payment.id,payment.invoiceUrl,ref]);res.json({url:payment.invoiceUrl,ativa:false});
 }catch(e){if(!released)await c.query('ROLLBACK');throw e;}finally{if(!released)c.release();}
 }));
 app.get('/api/saas/pagamentos',auth,admin,wrap(async(req,res)=>{res.json((await pool.query('SELECT pagamento_id,plano_codigo,valor_centavos,confirmado_em FROM saas_pagamentos WHERE instituicao_id=$1 ORDER BY confirmado_em DESC LIMIT 100',[req.user.instituicao_id])).rows);}));
 app.get('/api/saas/checkout',auth,admin,wrap(async(req,res)=>{res.json((await pool.query('SELECT url,plano_codigo FROM saas_checkout WHERE instituicao_id=$1',[req.user.instituicao_id])).rows[0]||null);}));
 app.post('/api/saas/checkout/confirmar',auth,admin,wrap(async(req,res)=>{const r=await confirm(pool,req.user.instituicao_id);res.status(r.erro?409:200).json(r);}));
 app.post('/api/saas/webhook/asaas',wrap(async(req,res)=>{const secret=process.env.ASAAS_WEBHOOK_TOKEN||'',given=req.get('asaas-access-token')||'';if(secret.length<32||Buffer.byteLength(secret)!==Buffer.byteLength(given)||!timingSafeEqual(Buffer.from(secret),Buffer.from(given)))return res.sendStatus(401);if(!['PAYMENT_CONFIRMED','PAYMENT_RECEIVED'].includes(req.body?.event))return res.sendStatus(200);const paymentId=req.body?.payment?.id;if(typeof paymentId!=='string')return res.sendStatus(400);const q=(await pool.query('SELECT instituicao_id FROM saas_checkout WHERE pagamento_id=$1',[paymentId])).rows[0];if(q){const r=await confirm(pool,q.instituicao_id);if(!r.ativa&&!r.erro)return res.sendStatus(503);if(r.erro)return res.sendStatus(409);}res.sendStatus(200);}));
}
