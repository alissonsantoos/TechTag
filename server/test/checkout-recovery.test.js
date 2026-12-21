import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import express from 'express';
import {confirm,installCheckout,sandboxStatus} from '../src/checkout.js';
const url=process.env.TEST_OPERATIONS_DATABASE_URL;
const plan='professional';
const invoiceUrl='https://sandbox.asaas.com/i/cobranca-teste';
test('Checkout recovery: orphan, payment recovery, cancellation and concurrency safeguards', {skip:!url},async t=>{
 const schema='checkout_test_'+randomUUID().replaceAll('-','');
 const setup=new pg.Client({connectionString:url});await setup.connect();
 let pool,server;
 const env={enabled:process.env.ASAAS_SANDBOX_ENABLED,key:process.env.ASAAS_API_KEY};
 try{
  await setup.query('CREATE SCHEMA '+schema);
  pool=new pg.Pool({connectionString:url,options:'-c search_path='+schema,max:4});
  await pool.query(`
   CREATE TABLE instituicoes(id uuid PRIMARY KEY,tipo text DEFAULT 'individual',limite_usuarios integer DEFAULT 1,codigo_convite text);
   CREATE TABLE planos(codigo text PRIMARY KEY,nome text,preco_centavos integer,limite_usuarios integer,limite_equipamentos integer,equipe boolean,publico boolean);
   INSERT INTO planos VALUES('individual','Individual',2990,1,150,false,true),('professional','Professional',7990,4,500,true,true);
   CREATE TABLE assinaturas(instituicao_id uuid PRIMARY KEY,plano_codigo text,status text,expira_em timestamptz);
   CREATE TABLE usuarios(instituicao_id uuid,ativo boolean);
   CREATE TABLE equipamentos(instituicao_id uuid,excluido_em timestamptz);
   CREATE TABLE saas_solicitacoes(instituicao_id uuid,status text);
   CREATE TABLE saas_checkout(instituicao_id uuid PRIMARY KEY,plano_codigo text,referencia uuid UNIQUE,pagamento_id text UNIQUE,url text,valor_centavos integer,plano_anterior text,criado_em timestamptz DEFAULT now());
   CREATE TABLE saas_pagamentos(pagamento_id text PRIMARY KEY,instituicao_id uuid,plano_codigo text,valor_centavos integer);
  `);
  async function seed({age=600000,id=null}={}){
   const tenant=randomUUID(),ref=randomUUID();
   await pool.query('INSERT INTO instituicoes(id) VALUES($1)',[tenant]);
   await pool.query("INSERT INTO assinaturas VALUES($1,'individual','ativa',now()+interval '5 days')",[tenant]);
   await pool.query("INSERT INTO saas_pagamentos VALUES($1,$2,'individual',2990)",['old_'+tenant,tenant]);
   await pool.query('INSERT INTO saas_checkout(instituicao_id,plano_codigo,referencia,pagamento_id,valor_centavos,plano_anterior,criado_em) VALUES($1,$2,$3,$4,7990,$5,$6)',[tenant,plan,ref,id,'individual',new Date(Date.now()-age)]);
   return {tenant,ref,id};
  }
  const local=q=>pool.query('SELECT * FROM saas_checkout WHERE instituicao_id=$1',[q.tenant]).then(r=>r.rows[0]);
  const current=q=>pool.query('SELECT plano_codigo FROM assinaturas WHERE instituicao_id=$1',[q.tenant]).then(r=>r.rows[0].plano_codigo);
  const payments=q=>pool.query('SELECT * FROM saas_pagamentos WHERE instituicao_id=$1',[q.tenant]).then(r=>r.rows.length);
  const payment=(q,status='PENDING',overrides={})=>({id:q.id||'pay_'+q.tenant,externalReference:q.ref,value:79.9,status,deleted:false,invoiceUrl,...overrides});
  const list=data=>({data,hasMore:false,totalCount:data.length});
  await t.test('old reservation: provider confirms zero charges; release without changing plan or payment history',async()=>{
   const q=await seed();
   const r=await confirm(pool,q.tenant,async path=>{assert.equal(new URL(path,'https://test.invalid').searchParams.get('externalReference'),q.ref);return list([])});
   assert.equal(r.liberada,true);assert.equal(await local(q),undefined);assert.equal(await current(q),'individual');assert.equal(await payments(q),1);
  });
  await t.test('recent reservation is preserved, including during cancel',async()=>{
   const q=await seed({age:1000});const r=await confirm(pool,q.tenant,async()=>list([]),true);
   assert.equal(r.liberada,undefined);assert.ok(await local(q));
  });
  await t.test('recover existing unpaid invoice, do not create or activate twice',async()=>{
   const q=await seed();let calls=0;
   const r=await confirm(pool,q.tenant,async path=>{calls++;assert.match(path,/externalReference=/);return list([payment(q)])});
   assert.equal(r.url,invoiceUrl);assert.equal((await local(q)).pagamento_id,payment(q).id);assert.equal(await current(q),'individual');assert.equal(calls,1);
   const verified=await confirm(pool,q.tenant,async path=>{assert.equal(path,'/payments/'+payment(q).id);return payment(q,'CONFIRMED')});
   assert.equal(verified.ativa,true);assert.equal(await current(q),plan);assert.equal(await local(q),undefined);assert.equal(await payments(q),2);
   await confirm(pool,q.tenant,async()=>{throw Error('no provider call expected')});assert.equal(await payments(q),2);
  });
  await t.test('malformed, conflicting, multiple or unavailable lookup keeps reservation',async()=>{
   for(const result of [list([payment({tenant:'other',ref:randomUUID()})]),list([{id:'bad',externalReference:'wrong',value:79.9}]),{data:[],hasMore:true,totalCount:2},{data:[],hasMore:false,totalCount:1},null]){
    const q=await seed();const r=await confirm(pool,q.tenant,async()=>result);assert.ok(r.erro);assert.ok(await local(q));assert.equal(await current(q),'individual');
   }
   const q=await seed();await assert.rejects(confirm(pool,q.tenant,async()=>{throw Error('provider unavailable')}));assert.ok(await local(q));
  });
  await t.test('explicit cancellation of verified unpaid charge requires provider confirmation and re-read',async()=>{
   const q=await seed({id:'pay_cancel_'+randomUUID()});let removed=false;
   const r=await confirm(pool,q.tenant,async(path,body,method)=>{assert.equal(path,'/payments/'+q.id);if(method==='DELETE'){removed=true;return {id:q.id,deleted:true}}return payment(q,'PENDING',{deleted:removed})},true);
   assert.equal(r.liberada,true);assert.equal(removed,true);assert.equal(await local(q),undefined);assert.equal(await current(q),'individual');assert.equal(await payments(q),1);
  });
  await t.test('cancel on confirmed payment reconciles, never sends DELETE',async()=>{
   const q=await seed({id:'pay_paid_'+randomUUID()});
   const r=await confirm(pool,q.tenant,async(path,body,method)=>{assert.notEqual(method,'DELETE');return payment(q,'RECEIVED')},true);
   assert.equal(r.ativa,true);assert.equal(await payments(q),2);
  });
  await t.test('conflicting payment or unverified removal must stay reserved',async()=>{
   const q=await seed({id:'pay_conflict_'+randomUUID()});let deleted=false;
   const r=await confirm(pool,q.tenant,async(path,body,method)=>{if(method==='DELETE'){deleted=true;return {id:q.id,deleted:true}}return payment(q,'PENDING',{value:1})},true);
   assert.equal(deleted,false);assert.ok(r.erro);assert.ok(await local(q));
   const other=await seed({id:'pay_remove_'+randomUUID()});
   const f=await confirm(pool,other.tenant,async(path,body,method)=>method==='DELETE'?{id:other.id,deleted:true}:payment(other),true);
   assert.ok(f.erro);assert.ok(await local(other));assert.equal(await current(other),'individual');
  });
  await t.test('customer failure no longer leaves orphan; uncertain payment failure retains reference',async()=>{
   const q=await seed();await pool.query('DELETE FROM saas_checkout WHERE instituicao_id=$1',[q.tenant]);
   process.env.ASAAS_SANDBOX_ENABLED='true';process.env.ASAAS_API_KEY='mock-only';
   let failCustomer=true,creates=0;
   const app=express();app.use(express.json());
   const auth=(req,res,next)=>{req.user={papel:'admin',instituicao_id:q.tenant,nome:'Teste',email:'ci@example.invalid'};next()};
   const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res)).catch(next);
   installCheckout(app,pool,auth,wrap,async(path)=>{if(path==='/customers'){if(failCustomer)throw Error('customer');return {id:'cus_test'}}if(path==='/payments'){creates++;throw Error('uncertain payment outcome')}throw Error('unexpected path')});
   app.use((e,req,res,next)=>res.status(500).json({erro:'mock'}));
   server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s))});
   const submit=()=>fetch('http://127.0.0.1:'+server.address().port+'/api/saas/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plano:plan,cpfCnpj:'00000000000'})});
   let r=await submit();assert.equal(r.status,503);assert.equal(await local(q),undefined);assert.equal(creates,0);
   failCustomer=false;r=await submit();assert.equal(r.status,500);assert.ok(await local(q));assert.equal(creates,1);
   r=await submit();assert.equal(r.status,409);assert.equal(creates,1);
  });
 }finally{
  if(server)await new Promise(resolve=>server.close(resolve));
  if(pool)await pool.end();
  await setup.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');await setup.end();
  if(env.enabled===undefined)delete process.env.ASAAS_SANDBOX_ENABLED;else process.env.ASAAS_SANDBOX_ENABLED=env.enabled;
  if(env.key===undefined)delete process.env.ASAAS_API_KEY;else process.env.ASAAS_API_KEY=env.key;
 }
});

test('payment availability never exposes credentials and stays disabled without a Sandbox key',()=>{
 assert.deepEqual(sandboxStatus({}),{ambiente:'sandbox',configurado:false,motivo:'credencial_ausente'});
 assert.deepEqual(sandboxStatus({ASAAS_SANDBOX_ENABLED:'true',ASAAS_API_KEY:'   '}),{ambiente:'sandbox',configurado:false,motivo:'credencial_ausente'});
 assert.deepEqual(sandboxStatus({ASAAS_SANDBOX_ENABLED:'false',ASAAS_API_KEY:'mock'}),{ambiente:'sandbox',configurado:false,motivo:'desativado'});
 assert.deepEqual(sandboxStatus({ASAAS_SANDBOX_ENABLED:'true',ASAAS_API_KEY:'mock-only'}),{ambiente:'sandbox',configurado:true,motivo:null});
});
