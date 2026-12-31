import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {agentSchema,directorySchema,networkAllowed,ingest} from '../src/network-inventory.js';
test('restricts scope, rejects extra data and normalizes machine identities',()=>{
 const a={codigo:'professional',status:'ativa',expira_em:null};
 assert.equal(networkAllowed(a),true);
 assert.equal(networkAllowed({...a,codigo:'individual'}),false);
 assert.equal(networkAllowed({...a,status:'inativa'}),false);
 assert.equal(networkAllowed({...a,expira_em:'2000-01-01'}),false);
 assert.equal(agentSchema.parse({hostname:'PC-01',dominio:'CORP.EXAMPLE',ips:['192.168.20.20']}).hostname,'pc-01');
 assert.equal(agentSchema.safeParse({hostname:'PC-01',dominio:'corp.example',senha:'x'}).success,false);
 assert.equal(directorySchema.safeParse({hostname:'PC-01',dominio:'corp.example',ad_guid:'fake'}).success,false);
});
const url=process.env.TEST_OPERATIONS_DATABASE_URL;
test('PostgreSQL: AD + Agent deduplication, tenant isolation, conflicts and limits',{skip:!url},async()=>{
 const db=new pg.Client({connectionString:url});await db.connect();
 const scope='techtag_rede_'+randomUUID().replace(/-/g,'');
 try{
  await db.query('CREATE SCHEMA '+scope);await db.query('SET search_path TO '+scope);
  await db.query((await readFile(new URL('../sql/supabase.sql',import.meta.url),'utf8')).replace('CREATE EXTENSION IF NOT EXISTS pgcrypto;',''));
  await db.query('ALTER TABLE equipamentos ADD COLUMN IF NOT EXISTS excluido_em timestamptz');
  const migration=await readFile(new URL('../sql/migrations/009_network_inventory.sql',import.meta.url),'utf8');await db.query(migration);await db.query(migration);
  const a=randomUUID(),b=randomUUID(),eq=randomUUID(),otherEq=randomUUID(),id=randomUUID(),ad_guid=randomUUID(),otherId=randomUUID();
  await db.query("INSERT INTO instituicoes(id,nome,tipo) VALUES($1,'A','profissional'),($2,'B','profissional')",[a,b]);
  await db.query("INSERT INTO equipamentos(id,instituicao_id,hostname,tipo,serie,patrimonio) VALUES($1,$2,'PC-01','Proprio','SERIE-01','P123'),($3,$4,'PC-01','Proprio','SERIE-01','B123')",[eq,a,otherEq,b]);
  for(const [tid,cid] of [[a,id],[b,otherId]]){
   const invite=randomUUID();
   await db.query("INSERT INTO rede_convites(id,instituicao_id,hash,tipo,nome,max_usos,expira_em) VALUES($1,$2,$3,'agent','teste',2,now()+interval '1 day')",[invite,tid,randomUUID()]);
   await db.query("INSERT INTO rede_clientes(id,instituicao_id,convite_id,instalacao_id,hash,tipo,nome) VALUES($1,$2,$3,$4,$5,'agent','teste')",[cid,tid,invite,randomUUID(),randomUUID()]);
  }
  const ad={instituicao_id:a,tipo:'directory'},agent={instituicao_id:a,tipo:'agent',id},d={hostname:'pc-01',dominio:'corp.example',ad_guid};
  assert.equal(await ingest(db,ad,d,2),'associado');
  assert.equal(await ingest(db,agent,{hostname:'pc-01',dominio:'corp.example',serie:'SERIE-01',ram_mib:8192},2),'associado');
  assert.equal(await ingest(db,ad,d,2),'associado');
  const row=(await db.query('SELECT * FROM rede_dispositivos WHERE instituicao_id=$1',[a])).rows;
  assert.equal(row.length,1);assert.equal(row[0].equipamento_id,eq);assert.equal(row[0].dados.ram_mib,8192);
  assert.equal(await ingest(db,ad,{...d,ad_guid:randomUUID()},2),'conflito');
  assert.equal(await ingest(db,agent,{hostname:'pc-01',dominio:'corp.example',serie:'OTHER'},2),'revisar');
  assert.equal((await db.query('SELECT patrimonio,serie FROM equipamentos WHERE id=$1',[eq])).rows[0].serie,'SERIE-01');
  assert.equal(await ingest(db,ad,{hostname:'pc-02',dominio:'corp.example',ad_guid:randomUUID()},2),'novo');
  assert.equal(await ingest(db,ad,{hostname:'pc-03',dominio:'corp.example',ad_guid:randomUUID()},2),'limite');
  assert.equal(await ingest(db,{instituicao_id:b,tipo:'agent',id:otherId},{hostname:'pc-01',dominio:'corp.example',serie:'SERIE-01'},2),'associado');
  assert.equal((await db.query('SELECT equipamento_id FROM rede_dispositivos WHERE instituicao_id=$1',[b])).rows[0].equipamento_id,otherEq);
  await assert.rejects(db.query('UPDATE rede_dispositivos SET equipamento_id=$1 WHERE instituicao_id=$2',[eq,b]),{code:'23503'});
 }finally{await db.query('RESET search_path');await db.query('DROP SCHEMA IF EXISTS '+scope+' CASCADE');await db.end();}
});
