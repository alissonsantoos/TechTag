import {randomUUID,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {paymentIdentityMatches,paymentMatches} from './payment-validation.js';
export {paymentMatches} from './payment-validation.js';

const endpoint='https://api-sandbox.asaas.com/v3';
const RECONCILE_GRACE_MS=5*60_000;
const unpaid=new Set(['PENDING','OVERDUE']);
class GatewayError extends Error {}
export function sandboxStatus(env=process.env){
 const enabled=env.ASAAS_SANDBOX_ENABLED==='true';
 const hasKey=typeof env.ASAAS_API_KEY==='string'&&env.ASAAS_API_KEY.trim().length>0;
 return {ambiente:'sandbox',configurado:enabled&&hasKey,motivo:!hasKey?'credencial_ausente':!enabled?'desativado':null};
}
async function asaas(path,body,method=body?'POST':'GET'){
 if(!sandboxStatus().configurado)throw new GatewayError('Pagamentos de teste indisponíveis. A administração do TechTag precisa configurar a integração.');
 try{
  const r=await fetch(endpoint+path,{method,headers:{access_token:process.env.ASAAS_API_KEY.trim(),'Content-Type':'application/json','User-Agent':'TechTag/0.12.0'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});
  if(r.status===401||r.status===403)throw new GatewayError('O Asaas recusou a autenticação. A administração do TechTag precisa revisar a chave Sandbox.');
  if(!r.ok)throw new GatewayError('O Asaas Sandbox recusou a operação (HTTP '+r.status+'). Confira os dados ou tente novamente.');
  return await r.json();
 }catch(e){if(e instanceof GatewayError)throw e;throw new GatewayError('Não foi possível consultar o Asaas Sandbox. Tente novamente; nenhuma nova cobrança será criada nesta verificação.')}
}
async function locked(pool,id,fn){
 const c=await pool.connect();
 try{await c.query('BEGIN');await c.query('SELECT id FROM instituicoes WHERE id=$1 FOR UPDATE',[id]);const result=await fn(c);await c.query('COMMIT');return result}
 catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
}
async function fits(c,id,p){const {rows:[u]}=await c.query('SELECT (SELECT count(*) FROM usuarios WHERE instituicao_id=$1 AND ativo) usuarios,(SELECT count(*) FROM equipamentos WHERE instituicao_id=$1 AND excluido_em IS NULL) equipamentos',[id]);return Number(u.usuarios)<=p.limite_usuarios&&Number(u.equipamentos)<=p.limite_equipamentos}
async function activate(c,id,p,expiry){
 await c.query("UPDATE instituicoes SET tipo=$2,limite_usuarios=$3,codigo_convite=CASE WHEN $2='profissional' THEN COALESCE(codigo_convite,$4) ELSE NULL END WHERE id=$1",[id,p.equipe?'profissional':'individual',p.limite_usuarios,randomUUID().replaceAll('-','').slice(0,8).toUpperCase()]);
 await c.query("UPDATE assinaturas SET plano_codigo=$2,status='ativa',expira_em=$3 WHERE instituicao_id=$1",[id,p.codigo,expiry]);
 await c.query("UPDATE saas_solicitacoes SET status='encerrada' WHERE instituicao_id=$1 AND status='pendente'",[id]);
}
function safeInvoiceUrl(value){
 try{const url=new URL(value);return url.protocol==='https:'&&(url.hostname==='asaas.com'||url.hostname.endsWith('.asaas.com'))?url.href:null}catch{return null}
}
const review=()=>({ativa:false,erro:'A cobrança requer revisão de segurança. Nenhum novo pagamento foi criado. Contate o suporte.'});
const waiting=(q)=>({ativa:false,url:safeInvoiceUrl(q.url),plano_codigo:q.plano_codigo,mensagem:q.url?'Pagamento aguardando confirmação.':'Cobrança em verificação. Tente novamente em alguns minutos.'});
async function release(c,id,q,mensagem){
 await c.query('DELETE FROM saas_checkout WHERE instituicao_id=$1 AND referencia=$2',[id,q.referencia]);
 return {ativa:false,liberada:true,mensagem};
}
// Reconcile by the immutable external reference before releasing a reservation without a payment ID.
async function recover(gateway,q){
 if(q.pagamento_id)return {payment:await gateway('/payments/'+encodeURIComponent(q.pagamento_id))};
 if(!q.referencia)return {review:true};
 const result=await gateway('/payments?'+new URLSearchParams({externalReference:q.referencia,limit:'2'}));
 if(!Array.isArray(result?.data)||result.hasMore!==false||(result.totalCount!==undefined&&Number(result.totalCount)!==result.data.length))return {review:true};
 if(result.data.length===0)return {empty:true};
 if(result.data.length!==1||!paymentIdentityMatches(result.data[0],q))return {review:true};
 return {payment:result.data[0]};
}
export async function confirm(pool,id,gateway=asaas,cancel=false,expectedReference){
 return locked(pool,id,async c=>{
  const q=(await c.query('SELECT s.*,p.codigo,p.equipe,p.limite_usuarios,p.limite_equipamentos,a.status AS assinatura_status,a.plano_codigo AS atual FROM saas_checkout s JOIN planos p ON p.codigo=s.plano_codigo JOIN assinaturas a ON a.instituicao_id=s.instituicao_id WHERE s.instituicao_id=$1',[id])).rows[0];
  if(expectedReference&&q?.referencia!==expectedReference)return {ativa:false,erro:'A cobrança selecionada mudou. Atualize a lista.'};
  if(!q)return {ativa:false,liberada:true,mensagem:'Não há cobrança pendente. Você pode escolher outro plano.'};
  const found=await recover(gateway,q);
  if(found.review)return review();
  if(found.empty){
   // Older versions could leave a committed reservation while sending the payment request.
   // Do not release a recent reservation; the old request may still be in flight.
   const age=Date.now()-new Date(q.criado_em).getTime();
   if(!Number.isFinite(age)||age<RECONCILE_GRACE_MS)return waiting(q);
   return release(c,id,q,'Nenhuma cobrança foi localizada no Asaas. Escolha outro plano.');
  }
  const payment=found.payment;
  if(!paymentIdentityMatches(payment,q))return review();
  q.pagamento_id=payment.id;q.url=safeInvoiceUrl(payment.invoiceUrl)||safeInvoiceUrl(q.url);
  await c.query('UPDATE saas_checkout SET pagamento_id=$2,url=$3 WHERE instituicao_id=$1 AND referencia=$4',[id,q.pagamento_id,q.url,q.referencia]);
  if(paymentMatches(payment,q)){
   if(q.atual!==q.plano_anterior||q.assinatura_status==='cancelada'||(q.assinatura_status==='suspensa'&&q.plano_anterior!=='pendente')||!await fits(c,id,q))return {ativa:false,erro:'Pagamento recebido, mas ativação requer revisão de segurança ou limites. Contate o suporte.'};
   await activate(c,id,q,new Date(Date.now()+30*86400000));
   await c.query('INSERT INTO saas_pagamentos(pagamento_id,instituicao_id,plano_codigo,valor_centavos) VALUES($1,$2,$3,$4)',[q.pagamento_id,id,q.codigo,q.valor_centavos]);
   await c.query('DELETE FROM saas_checkout WHERE instituicao_id=$1 AND referencia=$2',[id,q.referencia]);
   return {ativa:true};
  }
  // A removed, unpaid charge no longer needs to reserve the institution.
  if(payment.deleted===true&&unpaid.has(payment.status))return release(c,id,q,'A cobrança não paga foi cancelada. Escolha outro plano.');
  if(payment.deleted===true||!unpaid.has(payment.status))return review();
  if(!cancel)return waiting(q);
  // Cancellation is only an explicit administrator action, and only for verified unpaid Sandbox charges.
  const result=await gateway('/payments/'+encodeURIComponent(payment.id),undefined,'DELETE');
  if(result?.deleted!==true||result.id!==payment.id)return review();
  // Re-read provider state; a charge paid or not verifiably removed must remain reserved.
  const after=await gateway('/payments/'+encodeURIComponent(payment.id));
  if(!paymentIdentityMatches(after,q)||after.deleted!==true||!unpaid.has(after.status))return review();
  return release(c,id,q,'Cobrança de teste cancelada. Escolha outro plano.');
 });
}
export function installCheckout(app,pool,auth,wrap,gateway=asaas){
 const admin=(req,res,next)=>req.user.papel==='admin'?next():res.status(403).json({erro:'Apenas o administrador pode contratar.'});
 const providerError=(e,res)=>{if(e instanceof GatewayError)return res.status(503).json({erro:e.message});throw e};
 app.post('/api/saas/checkout',auth,admin,wrap(async(req,res)=>{
  const input=z.object({plano:z.enum(['free','individual','professional','enterprise']),cpfCnpj:z.string().regex(/^\d{11}$|^\d{14}$/).optional()}).parse(req.body);
  const id=req.user.instituicao_id;
  // Persist the reference before calling the provider. The second transaction holds the same
  // institution lock throughout creation, so verification and cancellation cannot race the payment POST.
  const reserved=await locked(pool,id,async c=>{
   const a=(await c.query('SELECT * FROM assinaturas WHERE instituicao_id=$1',[id])).rows[0];
   if(!a||a.status==='cancelada'||(a.status==='suspensa'&&a.plano_codigo!=='pendente'))return {status:403,erro:'Assinatura bloqueada pela administração.'};
   const p=(await c.query('SELECT * FROM planos WHERE codigo=$1 AND publico',[input.plano])).rows[0];
   if(!p||!await fits(c,id,p))return {status:409,erro:'O consumo atual excede os limites do plano.'};
   const old=(await c.query('SELECT * FROM saas_checkout WHERE instituicao_id=$1',[id])).rows[0];
   if(old)return {status:409,erro:'Já existe uma cobrança. Verifique ou cancele a contratação pendente antes de escolher outro plano.'};
   if(p.codigo==='free'){await activate(c,id,p,null);return {ativa:true}}
   if(!sandboxStatus().configurado)return {status:503,erro:'Pagamentos de teste indisponíveis. A administração do TechTag precisa configurar a integração.'};
   if(!input.cpfCnpj)return {status:400,erro:'Informe um CPF/CNPJ de teste.'};
   const ref=randomUUID();
   await c.query('INSERT INTO saas_checkout(instituicao_id,plano_codigo,referencia,valor_centavos,plano_anterior) VALUES($1,$2,$3,$4,$5)',[id,p.codigo,ref,p.preco_centavos,a.plano_codigo]);
   return {ref,p,a};
  });
  if(reserved.status)return res.status(reserved.status).json({erro:reserved.erro});
  if(reserved.ativa)return res.json({ativa:true});
  const {ref,p}=reserved;
  try{
   const result=await locked(pool,id,async c=>{
    const q=(await c.query('SELECT * FROM saas_checkout WHERE instituicao_id=$1 AND referencia=$2',[id,ref])).rows[0];
    if(!q)return {status:409,erro:'A tentativa anterior foi encerrada. Consulte os planos novamente.'};
    let customer;
    try{customer=await gateway('/customers',{name:req.user.nome,email:req.user.email,cpfCnpj:input.cpfCnpj});if(typeof customer?.id!=='string'||!customer.id)throw new GatewayError('Não foi possível cadastrar o cliente no Asaas Sandbox. Confira o CPF/CNPJ de teste.')}
    catch(e){
     // No charge request has been sent: it is safe to remove this local reservation.
     await c.query('DELETE FROM saas_checkout WHERE instituicao_id=$1 AND referencia=$2',[id,ref]);
     return {status:503,erro:e instanceof GatewayError?e.message:'Não foi possível preparar a cobrança de teste. Tente novamente.'};
    }
    // A network failure here is ambiguous: leave the reference for reconciliation, not another payment POST.
    const payment=await gateway('/payments',{customer:customer.id,billingType:'UNDEFINED',value:p.preco_centavos/100,dueDate:new Date(Date.now()+86400000).toISOString().slice(0,10),externalReference:ref,description:'TechTag Sandbox - '+p.nome});
    if(!paymentIdentityMatches(payment,q))return {status:503,erro:'Resposta da cobrança ainda não validada. Use Verificar pagamento antes de tentar outra contratação.'};
    const url=safeInvoiceUrl(payment.invoiceUrl);
    await c.query('UPDATE saas_checkout SET pagamento_id=$2,url=$3 WHERE instituicao_id=$1 AND referencia=$4',[id,payment.id,url,ref]);
    return {url,plano_codigo:p.codigo,ativa:false};
   });
   if(result.status)return res.status(result.status).json({erro:result.erro});
   return res.json(result);
  }catch(e){return providerError(e,res)}
 }));
 app.get('/api/saas/checkout/status',auth,admin,(req,res)=>{res.set('Cache-Control','no-store');res.json(sandboxStatus())});
 app.get('/api/saas/pagamentos',auth,admin,wrap(async(req,res)=>{res.json((await pool.query('SELECT pagamento_id,plano_codigo,valor_centavos,confirmado_em FROM saas_pagamentos WHERE instituicao_id=$1 ORDER BY confirmado_em DESC LIMIT 100',[req.user.instituicao_id])).rows)}));
 app.get('/api/saas/checkout',auth,admin,wrap(async(req,res)=>{res.json((await pool.query('SELECT url,plano_codigo FROM saas_checkout WHERE instituicao_id=$1',[req.user.instituicao_id])).rows[0]||null)}));
 const reconcile=cancel=>wrap(async(req,res)=>{try{const r=await confirm(pool,req.user.instituicao_id,gateway,cancel);return res.status(r.erro?409:200).json(r)}catch(e){return providerError(e,res)}});
 app.post('/api/saas/checkout/confirmar',auth,admin,reconcile(false));
 app.post('/api/saas/checkout/cancelar',auth,admin,reconcile(true));
 app.post('/api/saas/webhook/asaas',wrap(async(req,res)=>{
  const secret=process.env.ASAAS_WEBHOOK_TOKEN||'',given=req.get('asaas-access-token')||'';
  if(secret.length<32||Buffer.byteLength(secret)!==Buffer.byteLength(given)||!timingSafeEqual(Buffer.from(secret),Buffer.from(given)))return res.sendStatus(401);
  if(!['PAYMENT_CONFIRMED','PAYMENT_RECEIVED'].includes(req.body?.event))return res.sendStatus(200);
  const paymentId=req.body?.payment?.id,ref=req.body?.payment?.externalReference;
  if(typeof paymentId!=='string')return res.sendStatus(400);
  const q=(await pool.query('SELECT instituicao_id FROM saas_checkout WHERE pagamento_id=$1 OR (pagamento_id IS NULL AND referencia::text=$2)',[paymentId,typeof ref==='string'?ref:null])).rows[0];
  if(q){const r=await confirm(pool,q.instituicao_id,gateway);if(!r.ativa&&!r.erro&&!r.liberada)return res.sendStatus(503);if(r.erro)return res.sendStatus(409)}
  res.sendStatus(200);
 }));
}

export {locked,fits,activate,safeInvoiceUrl};
