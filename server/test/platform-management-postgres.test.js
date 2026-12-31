import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import express from 'express';
import {installPlatform,platformAllowed} from '../src/platform.js';
const url=process.env.TEST_OPERATIONS_DATABASE_URL;
test('owner guard: no configured ID, inactive or tenant administrator are not platform owners',()=>{
 const id=randomUUID();
 assert.equal(platformAllowed({id,ativo:true},''),false);
 assert.equal(platformAllowed({id,ativo:false},id),false);
 assert.equal(platformAllowed({id:randomUUID(),ativo:true,papel:'admin'},id),false);
 assert.equal(platformAllowed({id,ativo:true,papel:'membro'},id),true);
});
test('owner routes: cross-institution list, edit, block, archive, restore and audit',{skip:!url},async()=>{
 const client=new pg.Client({connectionString:url}),schema='platform_test_'+randomUUID().replaceAll('-','');
 const owner=randomUUID(),i=randomUUID(),j=randomUUID(),admin=randomUUID(),member=randomUUID();
 const prev=process.env.SUPER_ADMIN_USER_ID;process.env.SUPER_ADMIN_USER_ID=owner;
 await client.connect();
 let http;
 try{
  await client.query('CREATE SCHEMA '+schema);await client.query('SET search_path TO '+schema);
  await client.query((await readFile(new URL('../sql/supabase.sql',import.meta.url),'utf8')).replace('CREATE EXTENSION IF NOT EXISTS pgcrypto;',''));
  for(const name of ['001_saas','003_checkout','004_requests','005_direct','008_recurring_billing','011_financial_dashboard','011_financial_dashboard','002_platform','010_platform_management','010_platform_management'])await client.query(await readFile(new URL('../sql/migrations/'+name+'.sql',import.meta.url),'utf8'));
  await client.query("INSERT INTO instituicoes(id,nome,tipo) VALUES($1,'Owner','individual'),($2,'Cliente','profissional')",[i,j]);
  await client.query("UPDATE assinaturas SET plano_codigo='professional',status='ativa' WHERE instituicao_id=$1",[j]);
  await client.query("INSERT INTO usuarios(id,instituicao_id,nome,email,senha_hash,papel) VALUES($1,$2,'Owner','owner@example.invalid','never-return','admin'),($3,$4,'Admin','admin@example.invalid','never-return','admin'),($5,$4,'Membro','member@example.invalid','never-return','membro')",[owner,i,admin,j,member]);
  const pool={query:(...args)=>client.query(...args),connect:async()=>({query:(...args)=>client.query(...args),release(){}})};
  const app=express();app.use(express.json());
  const auth=async(req,res,next)=>{try{const id=req.get('x-test-user');const r=id?(await client.query('SELECT * FROM usuarios WHERE id=$1',[id])).rows[0]:null;if(!r?.ativo)return res.status(401).json({erro:'Sessão inválida'});req.user=r;next()}catch(e){next(e)}};
  const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
  installPlatform(app,pool,auth,wrap);
  app.use((err,req,res,next)=>res.status(err.name==='ZodError'?400:err.code==='23505'?409:500).json({erro:err.message}));
  http=app.listen(0,'127.0.0.1');await new Promise(resolve=>http.once('listening',resolve));
  const base='http://127.0.0.1:'+http.address().port+'/api/platform/';
  const get=(p,u=owner)=>fetch(base+p,{headers:{'x-test-user':u}});
  const patch=(id,body,u=owner)=>fetch(base+'usuarios/'+id,{method:'PATCH',headers:{'x-test-user':u,'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await fetch(base+'usuarios')).status,401);
  assert.equal((await get('usuarios',admin)).status,403);
  assert.equal((await patch(member,{acao:'bloquear'},admin)).status,403);
  assert.deepEqual(await (await get('access')).json(),{allowed:true});
  assert.deepEqual(await (await get('access',admin)).json(),{allowed:false});
  assert.equal((await get('resumo',admin)).status,403);
  const total=await (await get('resumo')).json();assert.equal(total.instituicoes,2);assert.equal(total.usuarios_ativos,3);assert.equal(total.equipamentos,0);
  assert.equal((await get('cobrancas-pendentes',admin)).status,403);
  assert.equal((await get('cobrancas-pendentes')).status,200);
  assert.equal((await get('recorrencias')).status,200);
  const action=await fetch(base+'recorrencias/'+randomUUID()+'/acao',{method:'POST',headers:{'x-test-user':owner,'Content-Type':'application/json'},body:JSON.stringify({acao:'verificar'})});assert.equal(action.status,404);
  const list=await (await get('usuarios')).json();assert.equal(list.itens.length,3);assert.ok(!JSON.stringify(list).includes('never-return'));
  assert.equal((await get('usuarios?q=Cliente')).status,200);
  assert.equal((await patch(owner,{acao:'bloquear'})).status,409);
  assert.equal((await patch(admin,{acao:'bloquear'})).status,409);
  assert.equal((await patch(member,{acao:'editar',nome:'Novo nome',email:'novo@example.invalid',papel:'membro'})).status,200);
  assert.equal((await patch(member,{acao:'arquivar'})).status,200);
  assert.equal((await get('access',member)).status,401);
  assert.equal((await patch(member,{acao:'reativar'})).status,409);
  const archived=await (await get('usuarios?status=arquivados')).json();assert.equal(archived.itens[0].id,member);
  assert.equal((await patch(member,{acao:'restaurar'})).status,200);
  assert.equal((await get('access',member)).status,401);
  assert.equal((await patch(member,{acao:'reativar'})).status,200);
  assert.equal((await get('access',member)).status,200);
  const audit=await (await get('auditoria')).json();assert.equal(audit.length,4);assert.ok(!JSON.stringify(audit).includes('never-return'));
  const rename=await fetch(base+'instituicoes/'+j,{method:'PATCH',headers:{'x-test-user':owner,'Content-Type':'application/json'},body:JSON.stringify({nome:'Empresa renovada'})});assert.equal(rename.status,200);
  assert.equal((await client.query('SELECT nome FROM instituicoes WHERE id=$1',[j])).rows[0].nome,'Empresa renovada');
  const institutions=await (await get('instituicoes')).json();assert.equal(institutions.find(r=>r.id===j).cobranca_aberta,false);
  assert.ok((await (await get('auditoria')).json()).some(r=>r.acao==='instituicao'));
  const plan=await fetch(base+'instituicoes/'+j+'/assinatura',{method:'PATCH',headers:{'x-test-user':owner,'Content-Type':'application/json'},body:JSON.stringify({plano_codigo:'enterprise',status:'ativa',expira_em:null})});assert.equal(plan.status,200);
  assert.equal((await client.query('SELECT plano_codigo FROM assinaturas WHERE instituicao_id=$1',[j])).rows[0].plano_codigo,'enterprise');

  // Finance: test both environments and real overdue evidence, rather than deriving debt from plan price.
  for(const path of ['financeiro','financeiro/clientes','financeiro/cobrancas']){
   assert.equal((await get(path,admin)).status,403);
   assert.equal((await fetch(base+path)).status,401);
  }
  assert.equal((await get('financeiro?ambiente=invalid')).status,400);
  const localMonth=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',year:'numeric',month:'2-digit'}).formatToParts(new Date());
  const mes=localMonth.find(p=>p.type==='year').value+'-'+localMonth.find(p=>p.type==='month').value;
  const expired=new Date(Date.now()-2*86400000).toISOString(),past=new Date(Date.now()-86400000).toISOString().slice(0,10),future=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
  await client.query("UPDATE assinaturas SET expira_em=$2 WHERE instituicao_id=$1",[j,expired]);
  for(const env of ['production','sandbox']){
   const acceptance=randomUUID(),rec=randomUUID(),amount=env==='production'?19990:7990;
   await client.query("INSERT INTO saas_aceites(id,instituicao_id,usuario_id,ambiente,plano_codigo,valor_centavos,versao,documento,documento_hash) VALUES($1,$2,$3,$4,'enterprise',$5,'v1','texto','hash')",[acceptance,j,admin,env,amount]);
   await client.query("INSERT INTO saas_recorrencias(id,instituicao_id,ambiente,plano_codigo,plano_anterior,valor_centavos,aceite_id,status,primeiro_vencimento,periodo_pago_ate,financeiro_conciliado_em) VALUES($1,$2,$3,'enterprise','free',$4,$5,'ativa',$6,$7,now())",[rec,j,env,amount,acceptance,past,expired]);
   await client.query("INSERT INTO saas_recorrencia_pagamentos(ambiente,pagamento_id,recorrencia_id,valor_centavos,vencimento,status,periodo_ate,confirmado_em) VALUES($1,'pay_shared',$2,$3,$4,'RECEIVED',now(),now())",[env,rec,amount,past]);
   // An observation that already exists in the ledger must not be counted as an open invoice.
   await client.query("INSERT INTO saas_cobrancas_observadas(ambiente,pagamento_id,recorrencia_id,valor_centavos,vencimento,status) VALUES($1,'pay_shared',$2,$3,$4,'PENDING'),($1,'pay_overdue',$2,$3,$4,'OVERDUE'),($1,'pay_future',$2,$3,$5,'PENDING')",[env,rec,amount,past,future]);
   await client.query("INSERT INTO saas_cobrancas_observadas(ambiente,pagamento_id,recorrencia_id,valor_centavos,vencimento,status,excluida) VALUES($1,'deleted',$2,$3,$4,'OVERDUE',true)",[env,rec,amount,past]);
  }
  const finance=async(env,path='')=>{const response=await get('financeiro'+path+'?ambiente='+env+'&mes='+mes);assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');return response.json()};
  const production=await finance('production'),sandbox=await finance('sandbox');
  assert.equal(production.indicadores.recebido_centavos,19990);
  assert.equal(production.indicadores.vencido_centavos,19990);
  assert.equal(production.indicadores.em_aberto_centavos,19990);
  assert.equal(production.indicadores.clientes_em_atraso,1);
  assert.equal(production.indicadores.acessos_vencidos,1);
  assert.equal(production.evolucao.length,6);
  assert.equal(production.evolucao.at(-1).valor_centavos,19990);
  assert.equal(sandbox.indicadores.recebido_centavos,7990);
  const customers=await finance('production','/clientes');
  assert.equal(customers.itens.find(r=>r.id===j).financeiro,'atraso');
  assert.equal(customers.itens.find(r=>r.id===j).acesso,'vencido');
  assert.equal(customers.itens.find(r=>r.id===i).financeiro,'sem_cobranca');
  const bills=await finance('production','/cobrancas');
  assert.equal(bills.itens.filter(r=>r.situacao==='vencida').length,1);
  assert.equal(bills.itens.filter(r=>r.situacao==='recebida').length,1);
  assert.equal((await (await get('financeiro/clientes?ambiente=production&mes='+mes+'&filtro=atraso&q=Empresa')).json()).itens.length,1);
  assert.equal((await client.query('SELECT ativo FROM usuarios WHERE id=$1',[admin])).rows[0].ativo,true);
 }finally{if(http)await new Promise(resolve=>http.close(resolve));await client.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');await client.end();if(prev===undefined)delete process.env.SUPER_ADMIN_USER_ID;else process.env.SUPER_ADMIN_USER_ID=prev;}
});
