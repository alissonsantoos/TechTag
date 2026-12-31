import {randomUUID,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {locked,fits,activate,safeInvoiceUrl,confirm,sandboxStatus} from './checkout.js';
import {billingConfig,billingMode,billingDocument,monthEnd,subscriptionMatches,paymentMatchesRecurring,paidStatuses,adverseStatuses} from './billing-policy.js';

class BillingError extends Error{constructor(message,status=503){super(message);this.status=status}}
const fail=(message,status)=>{throw new BillingError(message,status)};
const openSubscription=(c,id,mode)=>c.query("SELECT * FROM saas_recorrencias WHERE instituicao_id=$1 AND ambiente=$2 AND status<>'cancelada'",[id,mode]).then(r=>r.rows[0]);
const legacyPending=(c,id)=>c.query('SELECT url,plano_codigo FROM saas_checkout WHERE instituicao_id=$1',[id]).then(r=>r.rows[0]);
const today=()=>new Date(Date.now()-3*3600000).toISOString().slice(0,10);
const config=()=>billingConfig();
const document=()=>billingDocument();
function status(){
 const c=config();
 return {ambiente:c.production?'production':'sandbox',recorrente:true,configurado:c.configured,motivo:c.configured?null:'desativado',termos:document(),forma:'PIX'};
}
async function gateway(path,body,method=body?'POST':'GET'){
 const c=config();
 if(!c.configured)fail('A integração de cobrança está indisponível. Contate o suporte.');
 let r;
 try{r=await fetch(c.endpoint+path,{method,headers:{access_token:c.key,'Content-Type':'application/json','User-Agent':'TechTag/0.13.0'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});}
 catch{fail('Não foi possível consultar o Asaas. A tentativa foi preservada para verificação.')}
 if(!r.ok)fail('O Asaas não confirmou a operação (HTTP '+r.status+'). Verifique a tentativa antes de continuar.');
 try{return await r.json()}catch{fail('Resposta do Asaas indisponível. A tentativa foi preservada.')}
}
const safe=(q)=>({url:safeInvoiceUrl(q.url),plano_codigo:q.plano_codigo,recorrente:true,ambiente:q.ambiente,status:q.status,periodo_pago_ate:q.periodo_pago_ate});
async function storeAcceptance(c,user,p,mode,doc){
 const id=randomUUID();
 await c.query('INSERT INTO saas_aceites(id,instituicao_id,usuario_id,ambiente,plano_codigo,valor_centavos,versao,documento,documento_hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[id,user.instituicao_id,user.id,mode,p.codigo,p.preco_centavos,doc.versao,doc.texto,doc.hash]);
 return id;
}
async function markReview(c,q){
 if(q.status!=='cancelada')await c.query("UPDATE saas_recorrencias SET status='revisao',verificado_em=now() WHERE id=$1",[q.id]);
 return {ativa:false,...safe({...q,status:'revisao'}),mensagem:'A cobrança requer revisão do suporte. Nenhuma nova cobrança foi criada.'};
}
// All access changes use the provider's authenticated response, never webhook body fields.
async function applyPayment(c,q,p){
 if(!paymentMatchesRecurring(p,q)||typeof p.status!=='string'||!p.status||p.status.length>64)return false;
 // Store only provider-verified invoices. Financial visibility is separate from entitlement.
 const observed=await c.query(`INSERT INTO saas_cobrancas_observadas(ambiente,pagamento_id,recorrencia_id,valor_centavos,vencimento,status,excluida)
 VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(ambiente,pagamento_id) DO UPDATE
 SET status=excluded.status,excluida=excluded.excluida,observado_em=now()
 WHERE saas_cobrancas_observadas.recorrencia_id=excluded.recorrencia_id AND saas_cobrancas_observadas.valor_centavos=excluded.valor_centavos AND saas_cobrancas_observadas.vencimento=excluded.vencimento`,[q.ambiente,p.id,q.id,q.valor_centavos,p.dueDate,p.status,p.deleted===true]);
 if(!observed.rowCount)return false;
 if((p.deleted&&!adverseStatuses.has(p.status))||(!paidStatuses.has(p.status)&&!adverseStatuses.has(p.status)))return true;
 const end=monthEnd(p.dueDate);
 const old=(await c.query('SELECT * FROM saas_recorrencia_pagamentos WHERE ambiente=$1 AND pagamento_id=$2',[q.ambiente,p.id])).rows[0];
 if(old&&old.recorrencia_id!==q.id)return false;
 const sameCycle=(await c.query('SELECT pagamento_id FROM saas_recorrencia_pagamentos WHERE recorrencia_id=$1 AND vencimento=$2',[q.id,p.dueDate])).rows[0];
 if(sameCycle&&sameCycle.pagamento_id!==p.id)return false;
 const isPaid=paidStatuses.has(p.status);
 await c.query(`INSERT INTO saas_recorrencia_pagamentos(ambiente,pagamento_id,recorrencia_id,valor_centavos,vencimento,status,periodo_ate,confirmado_em)
 VALUES($1,$2,$3,$4,$5,$6,$7,CASE WHEN $8 THEN now() ELSE NULL END)
 ON CONFLICT(ambiente,pagamento_id) DO UPDATE SET status=excluded.status,confirmado_em=COALESCE(saas_recorrencia_pagamentos.confirmado_em,excluded.confirmado_em),atualizado_em=now()`,[q.ambiente,p.id,q.id,q.valor_centavos,p.dueDate,p.status,end,isPaid]);
 const a=(await c.query('SELECT * FROM assinaturas WHERE instituicao_id=$1',[q.instituicao_id])).rows[0];
 if(!isPaid){
  // A disputed/refunded current period cannot grant access; unrelated or newer periods are unaffected.
  if(q.status!=='cancelada'&&q.pagamento_atual===p.id&&a?.plano_codigo===q.plano_codigo&&a?.status==='ativa'&&q.periodo_pago_ate&&+new Date(a.expira_em)===+new Date(q.periodo_pago_ate)){
   await c.query("UPDATE assinaturas SET expira_em=LEAST(expira_em,now()) WHERE instituicao_id=$1",[q.instituicao_id]);
  }
  return false;
 }
 if(q.status==='cancelada'||q.status==='revisao')return true;
 if(old?.confirmado_em&&paidStatuses.has(old.status))return true;
 if(+new Date(end)<=Date.now())return true;
 if(q.periodo_pago_ate&&+new Date(end)<=+new Date(q.periodo_pago_ate))return true;
 const plan=(await c.query('SELECT * FROM planos WHERE codigo=$1',[q.plano_codigo])).rows[0];
 const expected=q.periodo_pago_ate?q.plano_codigo:q.plano_anterior;
 if(!a||!plan||a.plano_codigo!==expected||a.status==='cancelada'||(a.status==='suspensa'&&expected!=='pendente')||!await fits(c,q.instituicao_id,plan))return false;
 // Do not shorten an existing paid term. A verified new billing cycle extends only to its
 // provider due date + one calendar month; repeated webhooks cannot add another month.
 const expiry=a.plano_codigo===plan.codigo&&a.expira_em&&+new Date(a.expira_em)>+new Date(end)?new Date(a.expira_em):new Date(end);
 await activate(c,q.instituicao_id,plan,expiry);
 await c.query("UPDATE saas_recorrencias SET status='ativa',pagamento_atual=$2,periodo_pago_ate=$3 WHERE id=$1",[q.id,p.id,expiry]);
 q.status='ativa';q.pagamento_atual=p.id;q.periodo_pago_ate=expiry;
 return true;
}
async function recover(q,call){
 if(q.subscription_id)return call('/subscriptions/'+encodeURIComponent(q.subscription_id));
 if(!q.customer_id)return null;
 const result=await call('/subscriptions?'+new URLSearchParams({externalReference:q.id,customer:q.customer_id,includeDeleted:'true',limit:'2'}));
 if(!Array.isArray(result?.data)||result.hasMore!==false||result.data.length>1)fail('A contratação precisa ser conferida pelo suporte.',409);
 return result.data[0]||null;
}
async function reconcile(pool,id,call=gateway,cancel=false,expectedId){
 const mode=billingMode();
 return locked(pool,id,async c=>{
  let q=await openSubscription(c,id,mode);
  if(expectedId&&q?.id!==expectedId)fail('A recorrência selecionada mudou. Atualize a lista.',409);
  if(!q)return {ativa:false,liberada:true,mensagem:'Não há recorrência pendente.'};
  await c.query('UPDATE saas_recorrencias SET verificado_em=now() WHERE id=$1',[q.id]);
  if(q.status==='revisao'&&!cancel)return markReview(c,q);
  const sub=await recover(q,call);
  if(!sub){
   // A subscription POST might have succeeded despite a network error. Never create a
   // second financial obligation or release that reservation without provider evidence.
   if(cancel&&!q.customer_id&&Date.now()-new Date(q.criado_em).getTime()>5*60000){
    await c.query("UPDATE saas_recorrencias SET status='cancelada' WHERE id=$1",[q.id]);return {ativa:false,liberada:true,mensagem:'Tentativa sem cobrança encerrada.'};
   }
   return {ativa:false,...safe(q),mensagem:'Tentativa em verificação. Se persistir, contate o suporte antes de contratar novamente.'};
  }
  if(!subscriptionMatches(sub,q))return markReview(c,q);
  q.subscription_id=sub.id;
  if(q.status==='reservada')q.status='pendente';
  await c.query('UPDATE saas_recorrencias SET subscription_id=$2,status=$3 WHERE id=$1',[q.id,sub.id,q.status]);
  // Retrieve all already-issued invoices (pagination), oldest first before applying.
  const payments=[];let more=true;
  for(let offset=0;more&&offset<1200;offset+=100){
   const page=await call('/subscriptions/'+encodeURIComponent(sub.id)+'/payments?limit=100&offset='+offset);
   if(!Array.isArray(page?.data)||typeof page.hasMore!=='boolean')fail('Não foi possível conciliar as cobranças.');
   payments.push(...page.data);more=page.hasMore;
  }
  if(more)return markReview(c,q);
  payments.sort((a,b)=>String(a.dueDate).localeCompare(String(b.dueDate)));
  let needsReview=false;
  for(const p of payments){
   if(!await applyPayment(c,q,p))needsReview=true;
  }
  if(needsReview&&!cancel)return markReview(c,q);
  // A successful complete listing establishes freshness; deleted or no-longer-listed
  // invoices are removed from the open balance, never from the payment ledger.
  if(!needsReview){
   await c.query('UPDATE saas_cobrancas_observadas SET excluida=true,observado_em=now() WHERE recorrencia_id=$1 AND NOT (pagamento_id=ANY($2::text[])) AND NOT excluida',[q.id,payments.map(p=>p.id)]);
   await c.query('UPDATE saas_recorrencias SET financeiro_conciliado_em=now() WHERE id=$1',[q.id]);
  }
  const next=payments.find(p=>!p.deleted&&['PENDING','OVERDUE'].includes(p.status));
  q.url=safeInvoiceUrl(next?.invoiceUrl);
  await c.query('UPDATE saas_recorrencias SET url=$2 WHERE id=$1',[q.id,q.url]);
  if(cancel||sub.deleted===true){
   if(!sub.deleted){
    const removed=await call('/subscriptions/'+encodeURIComponent(sub.id),undefined,'DELETE');
    if(removed.id!==sub.id||removed.deleted!==true)return markReview(c,q);
   }
   await c.query("UPDATE saas_recorrencias SET status='cancelada',url=NULL WHERE id=$1",[q.id]);
   return {ativa:false,liberada:true,mensagem:'Recorrência encerrada. O período já pago permanece disponível.'};
  }
  const a=(await c.query('SELECT plano_codigo,status,expira_em FROM assinaturas WHERE instituicao_id=$1',[id])).rows[0];
  const active=q.status==='ativa'&&a?.plano_codigo===q.plano_codigo&&a.status==='ativa'&&!!a.expira_em&&+new Date(a.expira_em)>Date.now();
  return {ativa:active,...safe(q),mensagem:active?'Período pago confirmado.':'Aguardando confirmação do Pix pelo Asaas.'};
 });
}
export function installRecurringBilling(app,pool,auth,wrap){
 const admin=(req,res,next)=>req.user.papel==='admin'?next():res.status(403).json({erro:'Somente administradores podem gerenciar pagamentos.'});
 const route=fn=>wrap(async(req,res)=>{try{await fn(req,res)}catch(e){if(e instanceof BillingError)return res.status(e.status).json({erro:e.message});throw e}});
 const ensure=()=>{if(!config().configured)fail('Pagamento indisponível. A administração precisa concluir a configuração.')};
 app.get('/api/saas/checkout/status',auth,admin,(req,res)=>res.set('Cache-Control','no-store').json(status()));
 app.get('/api/saas/checkout',auth,admin,route(async(req,res)=>{
  const q=await openSubscription(pool,req.user.instituicao_id,billingMode());
  const legacy=!q&&billingMode()==='sandbox'?await legacyPending(pool,req.user.instituicao_id):null;
  res.json(q?safe(q):legacy?{...legacy,recorrente:false,ambiente:'sandbox'}:null);
 }));
 app.get('/api/saas/pagamentos',auth,admin,route(async(req,res)=>{
  const result=await pool.query(`SELECT p.pagamento_id,r.plano_codigo,p.valor_centavos,p.confirmado_em,p.ambiente,p.status FROM saas_recorrencia_pagamentos p JOIN saas_recorrencias r ON r.id=p.recorrencia_id WHERE r.instituicao_id=$1 AND p.confirmado_em IS NOT NULL
 UNION ALL SELECT pagamento_id,plano_codigo,valor_centavos,confirmado_em,'sandbox','RECEIVED' FROM saas_pagamentos WHERE instituicao_id=$1 ORDER BY confirmado_em DESC LIMIT 100`,[req.user.instituicao_id]);
  res.json(result.rows);
 }));
 app.post('/api/saas/checkout',auth,admin,route(async(req,res)=>{
  const input=z.object({plano:z.enum(['free','individual','professional','enterprise']),cpfCnpj:z.string().regex(/^\d{11}$|^\d{14}$/).optional(),aceite:z.literal(true),termos_hash:z.string(),valor_centavos:z.number().int().nonnegative()}).parse(req.body);
  const doc=document(),mode=billingMode(),id=req.user.instituicao_id;
  if(!['sandbox','production'].includes(mode)||input.termos_hash!==doc.hash)fail('Leia e aceite a versão atual dos termos.',409);
  const q=await locked(pool,id,async c=>{
   if(await openSubscription(c,id,mode)||(mode==='sandbox'&&await legacyPending(c,id)))fail('Encerre ou verifique a contratação existente antes de escolher outro plano.',409);
   const a=(await c.query('SELECT * FROM assinaturas WHERE instituicao_id=$1',[id])).rows[0];
   if(!a||a.status==='cancelada'||(a.status==='suspensa'&&a.plano_codigo!=='pendente'))fail('Assinatura bloqueada pela administração.',403);
   const p=(await c.query('SELECT * FROM planos WHERE publico AND codigo=$1',[input.plano])).rows[0];
   if(!p||p.preco_centavos!==input.valor_centavos||!await fits(c,id,p))fail('O preço ou os limites do plano mudaram. Consulte novamente.',409);
   if(p.codigo!=='free'){if(a.plano_codigo===p.codigo&&a.status==='ativa'&&a.expira_em&&+new Date(a.expira_em)>Date.now())fail('Este plano já está ativo. Aguarde o fim do período pago antes de contratar novamente.',409);ensure();if(!input.cpfCnpj)fail('Informe o CPF/CNPJ do pagador.',400);}
   // Production Free also requires reviewed terms rather than accepting a draft.
   if(mode==='production'&&(!config().configured))fail('Contratações reais ainda não foram autorizadas.');
   const acceptance=await storeAcceptance(c,req.user,p,mode,doc);
   if(p.codigo==='free'){await activate(c,id,p,null);return {ativa:true}}
   const ref=randomUUID(),due=today();
   await c.query("INSERT INTO saas_recorrencias(id,instituicao_id,ambiente,plano_codigo,plano_anterior,valor_centavos,aceite_id,status,primeiro_vencimento) VALUES($1,$2,$3,$4,$5,$6,$7,'reservada',$8)",[ref,id,mode,p.codigo,a.plano_codigo,p.preco_centavos,acceptance,due]);
   return {ref,p,due};
  });
  if(q.ativa)return res.json(q);
  // Persist the customer's ID before the potentially ambiguous subscription creation.
  await locked(pool,id,async c=>{
   const r=await openSubscription(c,id,mode);
   if(!r||r.id!==q.ref||r.customer_id)fail('Esta tentativa já está sendo verificada.',409);
   let customer;
   try{customer=await gateway('/customers',{name:req.user.nome,email:req.user.email,cpfCnpj:input.cpfCnpj});}
   catch(e){await c.query("UPDATE saas_recorrencias SET status='cancelada' WHERE id=$1",[q.ref]);return;}
   if(typeof customer?.id!=='string'||!customer.id.startsWith('cus_')){await c.query("UPDATE saas_recorrencias SET status='cancelada' WHERE id=$1",[q.ref]);return;}
   await c.query('UPDATE saas_recorrencias SET customer_id=$2 WHERE id=$1',[q.ref,customer.id]);
  });
  await locked(pool,id,async c=>{
   const r=await openSubscription(c,id,mode);
   if(!r||r.id!==q.ref||!r.customer_id)fail('Não foi possível preparar o cadastro do pagador. Confira seus dados.',400);
   const sub=await gateway('/subscriptions',{customer:r.customer_id,billingType:'PIX',cycle:'MONTHLY',value:q.p.preco_centavos/100,nextDueDate:q.due,externalReference:q.ref,description:'TechTag - '+q.p.nome+' - mensal'});
   if(!subscriptionMatches(sub,r))fail('Assinatura enviada ao Asaas; aguarde a conciliação.',409);
   await c.query("UPDATE saas_recorrencias SET subscription_id=$2,status='pendente' WHERE id=$1",[q.ref,sub.id]);
  });
  res.json(await reconcile(pool,id));
 }));
 const check=cancel=>route(async(req,res)=>{
  const id=req.user.instituicao_id;
  if(billingMode()==='sandbox'&&await legacyPending(pool,id)){
   if(!sandboxStatus().configurado)fail('Integração Sandbox indisponível.');
   const r=await confirm(pool,id,undefined,cancel);return res.status(r.erro?409:200).json(r);
  }
  ensure();res.json(await reconcile(pool,id,gateway,cancel));
 });
 app.post('/api/saas/checkout/confirmar',auth,admin,check(false));
 app.post('/api/saas/checkout/cancelar',auth,admin,check(true));
 app.post('/api/saas/webhook/asaas-recorrente',route(async(req,res)=>{
  const c=config(),given=req.get('asaas-access-token')||'';
  if(!c.configured||c.token.length<32||Buffer.byteLength(c.token)!==Buffer.byteLength(given)||!timingSafeEqual(Buffer.from(c.token),Buffer.from(given)))return res.sendStatus(401);
  const event=req.body?.event,pid=req.body?.payment?.id,sid=req.body?.payment?.subscription;
  if(typeof event!=='string'||!event.startsWith('PAYMENT_')||typeof pid!=='string'||typeof sid!=='string')return res.sendStatus(200);
  const q=(await pool.query('SELECT * FROM saas_recorrencias WHERE ambiente=$1 AND subscription_id=$2',[c.mode,sid])).rows[0];
  if(!q)return res.sendStatus(200); // newly created rows with no stored ID are reconciled by reference
  await locked(pool,q.instituicao_id,async client=>{
   const fresh=(await client.query('SELECT * FROM saas_recorrencias WHERE id=$1',[q.id])).rows[0];
   const p=await gateway('/payments/'+encodeURIComponent(pid));
   if(!await applyPayment(client,fresh,p))await markReview(client,fresh);
  });
  res.sendStatus(200);
 }));
}
let running=false;
export async function reconcileRecurring(pool){
 if(running||!config().configured)return;
 running=true;
 try{
  const {rows}=await pool.query("SELECT instituicao_id FROM saas_recorrencias WHERE ambiente=$1 AND status IN ('reservada','pendente','ativa') AND (verificado_em IS NULL OR verificado_em < now() - CASE WHEN status='ativa' AND periodo_pago_ate>now()+interval '2 days' THEN interval '6 hours' WHEN status='ativa' THEN interval '15 minutes' ELSE interval '2 minutes' END) ORDER BY verificado_em ASC NULLS FIRST LIMIT 10",[billingMode()]);
  for(const r of rows)try{await reconcile(pool,r.instituicao_id)}catch{await pool.query('UPDATE saas_recorrencias SET verificado_em=now() WHERE instituicao_id=$1 AND ambiente=$2 AND status<>\'cancelada\'',[r.instituicao_id,billingMode()]);console.warn('[billing] Conciliação pendente; consulte a integração.')}
 }catch{console.warn('[billing] Não foi possível consultar recorrências.')}finally{running=false}
}

export {reconcile,applyPayment};
