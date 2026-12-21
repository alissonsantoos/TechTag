import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';
import {once} from 'node:events';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pg from 'pg';

const url=process.env.TEST_OPERATIONS_DATABASE_URL;
async function freePort(){
 const socket=createServer();
 await new Promise((resolve,reject)=>{socket.once('error',reject);socket.listen(0,'127.0.0.1',resolve)});
 const port=socket.address().port;await new Promise(r=>socket.close(r));return port;
}
async function start(dsn){
 const port=await freePort();
 const proc=spawn(process.execPath,['src/server.js'],{cwd:new URL('../',import.meta.url),env:{...process.env,DATABASE_URL:dsn,JWT_SECRET:'isolated-ci-startup-key-not-for-production-123',PORT:String(port),PG_SSL:'false',ASAAS_SANDBOX_ENABLED:'false',TRUST_PROXY:'false'},stdio:['ignore','pipe','pipe']});
 let logs='';
 proc.stdout.on('data',b=>{logs+=b});
 proc.stderr.on('data',b=>{logs+=b});
 const base='http://127.0.0.1:'+port;
 async function waitHealth(expected){
  for(let i=0;i<250;i++){
   if(proc.exitCode!==null||proc.signalCode!==null)throw Error('API encerrou: '+logs);
   try{const r=await fetch(base+'/health',{signal:AbortSignal.timeout(1000)});if(r.status===expected)return await r.json()}catch{}
   await delay(80);
  }
  throw Error('Sem /health '+expected+': '+logs);
 }
 async function stop(){if(proc.exitCode===null&&proc.signalCode===null){const ended=once(proc,'exit');proc.kill();await ended}}
 return {proc,base,waitHealth,stop,logs:()=>logs};
}
test('Inicialização real: HTTP responde 503 durante migração, login e contratos funcionam quando pronta; reinício não repete migrações',{skip:!url,timeout:90000},async()=>{
 const schema='techtag_boot_'+randomUUID().replace(/-/g,'');
 const c=new pg.Client({connectionString:url});
 await c.connect();
 const dsn=new URL(url);dsn.searchParams.set('options','-c search_path='+schema);
 let app,locked=false;
 try{
  await c.query('CREATE SCHEMA '+schema);
  await c.query('SET search_path TO '+schema);
  await c.query((await readFile(new URL('../sql/supabase.sql',import.meta.url),'utf8')).replace('CREATE EXTENSION IF NOT EXISTS pgcrypto;',''));
  const institute=randomUUID(),user=randomUUID(),contract=randomUUID(),email='startup-ci@example.com',password='senha-de-teste-123';
  await c.query("INSERT INTO instituicoes(id,nome,tipo) VALUES($1,'Startup CI','profissional')",[institute]);
  await c.query("INSERT INTO usuarios(id,instituicao_id,nome,email,senha_hash,papel) VALUES($1,$2,'Teste',$3,$4,'admin')",[user,institute,email,await bcrypt.hash(password,4)]);
  await c.query("INSERT INTO contratos(id,instituicao_id,fornecedor,numero,data_inicio,data_vencimento) VALUES($1,$2,'Fornecedor','C1','2026-01-01','2027-01-01')",[contract,institute]);
  await c.query('BEGIN');locked=true;
  await c.query('LOCK TABLE contratos IN ACCESS EXCLUSIVE MODE');
  app=await start(dsn.href);
  assert.equal((await app.waitHealth(503)).database,'starting');
  const early=await fetch(app.base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,senha:password})});
  assert.equal(early.status,503);
  await c.query('COMMIT');locked=false;
  assert.equal((await app.waitHealth(200)).database,'connected');
  const login=await fetch(app.base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,senha:password})});
  assert.equal(login.status,200,app.logs());
  const {token}=await login.json();assert.ok(token);
  const payload=jwt.decode(token);assert.equal(payload.exp-payload.iat,7*86400);
  for(const [sessao,seconds] of [['web',8*3600],['web_persistente',7*86400]]){const result=await fetch(app.base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,senha:password,sessao})});assert.equal(result.status,200);const tokenData=jwt.decode((await result.json()).token);assert.equal(tokenData.exp-tokenData.iat,seconds)}
  const contracts=await fetch(app.base+'/api/contratos',{headers:{Authorization:'Bearer '+token}});
  assert.equal(contracts.status,200);
  assert.equal((await contracts.json()).find(x=>x.id===contract).tipo_contrato,'locacao');
  assert.equal((await c.query("SELECT 1 FROM techtag_schema_migrations WHERE nome='007_contract_types'")).rowCount,1);
  const rows=(await c.query('SELECT nome,aplicada_em FROM techtag_schema_migrations ORDER BY nome')).rows;
  await app.stop();app=await start(dsn.href);
  await app.waitHealth(200);
  assert.deepEqual((await c.query('SELECT nome,aplicada_em FROM techtag_schema_migrations ORDER BY nome')).rows,rows);
  assert.ok(app.logs().includes('007_contract_types já aplicada'),app.logs());
 }finally{
  if(locked)await c.query('ROLLBACK');
  if(app)await app.stop();
  await c.query('RESET search_path');await c.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');await c.end();
 }
});
