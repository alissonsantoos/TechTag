import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {installOperations} from '../src/operations.js';
const tenant='10000000-0000-4000-8000-000000000001';
const other='10000000-0000-4000-8000-000000000002';
const user='20000000-0000-4000-8000-000000000001';
const id='30000000-0000-4000-8000-000000000001';
async function run(fn){
  const calls=[];
  const query=async(sql,args=[])=>{calls.push({sql,args});if(sql.includes('FOR UPDATE'))return {rowCount:1,rows:[{categoria:'termo',estado:'aberto',destinatario_id:user}]};if(sql.includes('FOR SHARE'))return {rowCount:0,rows:[]};return {rowCount:0,rows:[]};};
  const pool={query,connect:async()=>({query,release(){}})};
  const app=express();app.use(express.json());
  const auth=(req,res,next)=>{if(!req.headers.authorization)return res.sendStatus(401);req.user={instituicao_id:tenant,id:user,papel:req.headers.authorization==='admin'?'admin':'membro',nome:'Teste'};req.plano={contratos:false};next();};
  installOperations(app,pool,auth,fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next));
  app.use((err,req,res,next)=>res.status(err.name==='ZodError'?400:500).json({erro:err.message}));
  const server=app.listen(0,'127.0.0.1');
  try{await new Promise(r=>server.once('listening',r));const address='http://127.0.0.1:'+server.address().port;
    const req=async(path,who='admin',method='GET',body)=>{const r=await fetch(address+'/api/operacoes'+path,{method,headers:{...(who?{Authorization:who}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json().catch(()=>null)}};
    await fn(req,calls);
  }finally{await new Promise(r=>server.close(r))}
}
test('scope, admin roles, contract entitlements and query paging',()=>run(async(req,calls)=>{
  assert.equal((await req('?categoria=licenca',null)).status,401);
  assert.equal((await req('?categoria=licenca','membro')).status,403);
  assert.equal((await req('?categoria=aditivo')).status,403);
  assert.equal((await req('/resumo','membro')).status,403);
  assert.equal((await req('?categoria=termo&pagina=2&q=abc','membro')).status,200);
  const last=calls.at(-1);assert.match(last.sql,/o.instituicao_id=\$1/);assert.match(last.sql,/o.destinatario_id=\$2/);assert.deepEqual(last.args,[tenant,user,'termo',false,'abc',100]);
  assert.equal((await req('/catalogo?tipo=usuarios')).status,400);
  assert.equal((await req('/catalogo?tipo=contratos')).status,403);
}));
test('create rejects cross-tenant references, invalid values and extra fields',()=>run(async(req,calls)=>{
  const payload={categoria:'manutencao',titulo:'Reparo',equipamento_id:other,dados:{tipo:'corretiva',descricao:'Reparo'}};
  assert.equal((await req('','admin','POST',payload)).status,404);
  assert.ok(calls.some(q=>q.sql.includes('FOR SHARE')&&q.args[0]===other&&q.args[1]===tenant));
  assert.equal((await req('','membro','POST',payload)).status,403);
  assert.equal((await req('','admin','POST',{...payload,instituicao_id:other})).status,400);
  assert.equal((await req('','admin','POST',{categoria:'licenca',titulo:'Office',dados:{quantidade:2,utilizadas:3}})).status,400);
}));
test('custody acceptance requires explicit confirmation and the bound account',()=>run(async(req,calls)=>{
  assert.equal((await req('/'+id+'/acao','membro','POST',{acao:'aceitar',confirmacao:false})).status,400);
  assert.equal((await req('/'+id+'/acao','membro','POST',{acao:'aceitar',confirmacao:true})).status,200);
  const update=calls.find(q=>q.sql.includes('UPDATE operacoes'));
  assert.equal(update.args[0],tenant);assert.equal(update.args[1],id);assert.equal(update.args[2],'aceito');assert.equal(update.args[3],user);
}));
test('batch inventory limited, tenant-scoped, validated and deduplicated',()=>run(async(req,calls)=>{
  assert.equal((await req('/inventario/importar','membro','POST',[{hostname:'PC-1'}])).status,403);
  assert.equal((await req('/inventario/importar','admin','POST',Array(101).fill({hostname:'PC-1'}))).status,400);
  assert.equal((await req('/inventario/importar','admin','POST',[{hostname:'PC-1',senha:'not-allowed'}])).status,400);
  assert.equal((await req('/inventario/importar','admin','POST',[{hostname:'PC-1'}])).status,201);
  const last=calls.at(-1);assert.match(last.sql,/ON CONFLICT DO NOTHING/);assert.equal(last.args[0],tenant);
}));

test('official inventory and linked conference require admin and scoped equipment',()=>run(async(req,calls)=>{
  const payload={id,equipamento_id:other,resultado:'conferido',observacoes:''};
  assert.equal((await req('/inventario/cadastro',null)).status,401);
  assert.equal((await req('/inventario/cadastro','membro')).status,403);
  assert.equal((await req('/inventario/cadastro')).status,200);
  assert.deepEqual(calls.at(-1).args,[tenant]);
  assert.match(calls.at(-1).sql,/e.instituicao_id=\$1 AND e.excluido_em IS NULL/);
  assert.equal((await req('/inventario/conferir','membro','POST',payload)).status,403);
  assert.equal((await req('/inventario/conferir','admin','POST',{...payload,resultado:'divergencia'})).status,400);
  assert.equal((await req('/inventario/conferir','admin','POST',{...payload,instituicao_id:other})).status,400);
  assert.equal((await req('/inventario/conferir','admin','POST',payload)).status,409);
  const insert=calls.find(x=>x.sql.includes('INSERT INTO operacoes(id,'));
  assert.ok(insert);assert.deepEqual(insert.args,[tenant,other,id,user,'conferido','Conferido']);
}));
