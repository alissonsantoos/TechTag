import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import express from 'express';
import {installAcceptanceHistory} from '../src/acceptance-history.js';
import {applyPayment,reconcile,installRecurringBilling} from '../src/recurring-billing.js';
import {monthEnd,billingDocument} from '../src/billing-policy.js';
const url=process.env.TEST_OPERATIONS_DATABASE_URL;
test('recurring PostgreSQL: additive migration, unique open recurrence, verified renewal, replay, cancellation and isolation',{skip:!url},async()=>{
 const client=new pg.Client({connectionString:url});
 const schema='billing_test_'+randomUUID().replaceAll('-','');
 const prev=process.env.ASAAS_BILLING_MODE;
 process.env.ASAAS_BILLING_MODE='sandbox';
 await client.connect();
 try{
  await client.query('CREATE SCHEMA '+schema);await client.query('SET search_path TO '+schema);
  await client.query((await readFile(new URL('../sql/supabase.sql',import.meta.url),'utf8')).replace('CREATE EXTENSION IF NOT EXISTS pgcrypto;',''));
  for(const name of ['001_saas','003_checkout','004_requests','005_direct','008_recurring_billing','008_recurring_billing'])await client.query(await readFile(new URL('../sql/migrations/'+name+'.sql',import.meta.url),'utf8'));
  const i=randomUUID(),u=randomUUID(),r=randomUUID(),a=randomUUID(),other=randomUUID(),due=new Date().toISOString().slice(0,10);
  await client.query("INSERT INTO instituicoes(id,nome,tipo) VALUES($1,'A','individual'),($2,'B','individual')",[i,other]);
  await client.query("INSERT INTO usuarios(id,instituicao_id,nome,email,senha_hash) VALUES($1,$2,'Admin','a@example.invalid','fake')",[u,i]);
  await client.query("UPDATE assinaturas SET plano_codigo='free',status='ativa',expira_em=NULL WHERE instituicao_id=$1",[i]);
  await client.query("INSERT INTO saas_aceites(id,instituicao_id,usuario_id,ambiente,plano_codigo,valor_centavos,versao,documento,documento_hash) VALUES($1,$2,$3,'sandbox','individual',2990,'v1','texto','hash')",[a,i,u]);
  const insert="INSERT INTO saas_recorrencias(id,instituicao_id,ambiente,plano_codigo,plano_anterior,valor_centavos,aceite_id,customer_id,subscription_id,status,primeiro_vencimento) VALUES($1,$2,'sandbox','individual','free',2990,$3,'cus_test','sub_test','pendente',$4)";
  await client.query(insert,[r,i,a,due]);
  await assert.rejects(client.query(insert.replace("'sub_test'","'sub_other'"),[randomUUID(),i,a,due]),{code:'23505'});
  const provider={id:'sub_test',externalReference:r,customer:'cus_test',billingType:'PIX',cycle:'MONTHLY',value:29.9};
  const pay={id:'pay_test',subscription:'sub_test',customer:'cus_test',billingType:'PIX',value:29.9,dueDate:due,status:'RECEIVED'};
  const pool={query:(...args)=>client.query(...args),connect:async()=>({query:(...args)=>client.query(...args),release(){}})};
  const gateway=async(path,body,method)=>method==='DELETE'?{id:'sub_test',deleted:true}:path.includes('/payments?')?{data:[pay],hasMore:false}:provider;
  assert.equal((await reconcile(pool,i,gateway)).ativa,true);
  assert.equal((await reconcile(pool,i,gateway)).ativa,true);
  assert.equal((await client.query('SELECT count(*)::int n FROM saas_recorrencia_pagamentos')).rows[0].n,1);
  const expiry=(await client.query('SELECT expira_em FROM assinaturas WHERE instituicao_id=$1',[i])).rows[0].expira_em;
  assert.equal(expiry.toISOString(),monthEnd(due));
  assert.equal((await client.query('SELECT plano_codigo FROM assinaturas WHERE instituicao_id=$1',[other])).rows[0].plano_codigo,'pendente');
  const q=(await client.query('SELECT * FROM saas_recorrencias WHERE id=$1',[r])).rows[0];
  assert.equal(await applyPayment(client,q,{...pay,id:'pay_wrong',value:1}),false);
  assert.equal((await reconcile(pool,i,gateway,true)).liberada,true);
  assert.equal((await client.query('SELECT status FROM saas_recorrencias WHERE id=$1',[r])).rows[0].status,'cancelada');
  assert.equal((await client.query('SELECT expira_em FROM assinaturas WHERE instituicao_id=$1',[i])).rows[0].expira_em.toISOString(),expiry.toISOString());
  // Exercise the actual routes with the local PostgreSQL schema; never contact Asaas.
  const app=express();app.use(express.json());
  const auth=(req,res,next)=>{req.user={id:u,instituicao_id:req.get('x-test-other')?other:i,papel:req.get('x-test-member')?'membro':'admin'};next()};
  const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
  installAcceptanceHistory(app,pool,auth,wrap);installRecurringBilling(app,pool,auth,wrap);
  app.use((err,req,res,next)=>res.status(err.name==='ZodError'?400:500).json({erro:err.message}));
  const http=app.listen(0,'127.0.0.1');await new Promise(resolve=>http.once('listening',resolve));
  try{
   const base='http://127.0.0.1:'+http.address().port+'/api/saas/';
   const doc=billingDocument();
   const offer={plano:'free',aceite:true,termos_hash:doc.hash,valor_centavos:0};
   const post=body=>fetch(base+'checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   assert.equal((await post({...offer,aceite:false})).status,400);
   assert.equal((await post({...offer,termos_hash:'old'})).status,409);
   assert.equal((await post({...offer,valor_centavos:1})).status,409);
   assert.equal((await client.query('SELECT count(*)::int n FROM saas_aceites')).rows[0].n,1);
   assert.equal((await post(offer)).status,200);
   const listResponse=await fetch(base+'aceites');
   assert.equal(listResponse.headers.get('cache-control'),'no-store');
   const list=await listResponse.json();assert.equal(list.itens.length,2);
   const accepted=list.itens.find(x=>x.versao===doc.versao);
   assert.ok(accepted);assert.equal(accepted.documento_hash,doc.hash);assert.equal(accepted.valor_centavos,0);
   const receipt=await (await fetch(base+'aceites/'+accepted.id)).json();
   assert.equal(receipt.documento,doc.texto);assert.equal(receipt.usuario_id,u);assert.equal(receipt.instituicao_id,i);
   const older=await (await fetch(base+'aceites/'+a)).json();assert.equal(older.documento,'texto');assert.equal(older.versao,'v1');
   assert.equal((await fetch(base+'aceites/'+accepted.id,{headers:{'x-test-other':'1'}})).status,404);
   assert.deepEqual((await (await fetch(base+'aceites',{headers:{'x-test-other':'1'}})).json()).itens,[]);
   assert.equal((await fetch(base+'aceites',{headers:{'x-test-member':'1'}})).status,403);
   assert.equal((await fetch(base+'aceites/'+accepted.id,{headers:{'x-test-member':'1'}})).status,403);
  }finally{await new Promise(resolve=>http.close(resolve))}

 }finally{if(prev===undefined)delete process.env.ASAAS_BILLING_MODE;else process.env.ASAAS_BILLING_MODE=prev;await client.query('ROLLBACK');await client.query('RESET search_path');await client.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');await client.end();}
});
