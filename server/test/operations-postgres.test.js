import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {inventoryCatalogSQL,inventoryConfirmSQL} from '../src/operations.js';
const url=process.env.TEST_OPERATIONS_DATABASE_URL;
test('PostgreSQL: migration, tenant FK, audit, import deduplication', {skip:!url}, async()=>{
  const client=new pg.Client({connectionString:url});
  const schema='techtag_test_'+randomUUID().replace(/-/g,'');
  await client.connect();
  try{
    await client.query('CREATE SCHEMA '+schema);
    await client.query('SET search_path TO '+schema);
    const base=(await readFile(new URL('../sql/supabase.sql',import.meta.url),'utf8')).replace('CREATE EXTENSION IF NOT EXISTS pgcrypto;','');
    await client.query(base);
    for(const table of ['equipamentos','contratos','responsaveis'])await client.query('ALTER TABLE '+table+' ADD COLUMN excluido_em timestamptz');
    const migration=await readFile(new URL('../sql/migrations/006_operations.sql',import.meta.url),'utf8');
    await client.query(migration);await client.query(migration);
    const a=randomUUID(),b=randomUUID(),u=randomUUID(),e=randomUUID();
    await client.query("INSERT INTO instituicoes(id,nome,tipo) VALUES($1,'A','profissional'),($2,'B','profissional')",[a,b]);
    await client.query("INSERT INTO equipamentos(id,instituicao_id,hostname,tipo) VALUES($1,$2,'PC','Proprio')",[e,a]);
    const insert="INSERT INTO operacoes(instituicao_id,categoria,titulo,equipamento_id,dados,criado_por,atualizado_por) VALUES ($1,'patrimonio','PC',$2,'{}',$3,$3) RETURNING id";
    await assert.rejects(client.query(insert,[b,e,u]),{code:'23503'});
    const id=(await client.query(insert,[a,e,u])).rows[0].id;
    await assert.rejects(client.query(insert,[a,e,u]),{code:'23505'});
    await client.query("UPDATE operacoes SET estado='arquivado' WHERE id=$1 AND instituicao_id=$2",[id,a]);
    await client.query(insert,[a,e,u]);
    assert.equal((await client.query('SELECT count(*)::int AS n FROM operacoes_auditoria WHERE operacao_id=$1 AND instituicao_id=$2',[id,a])).rows[0].n,2);
    const imp="INSERT INTO operacoes(instituicao_id,categoria,titulo,referencia,dados,criado_por,atualizado_por) SELECT $1,'inventario',x->>'hostname','',x,$2,$2 FROM jsonb_array_elements($3::jsonb) x ON CONFLICT DO NOTHING RETURNING id";
    assert.equal((await client.query(imp,[a,u,JSON.stringify([{hostname:'PC1'},{hostname:'pc1'}])])).rowCount,1);
    assert.equal((await client.query(imp,[b,u,JSON.stringify([{hostname:'PC1'}])])).rowCount,1);

    // Official inventory includes both property types, excludes trash and other tenants.
    const locado=randomUUID(), deleted=randomUUID(), outsider=randomUUID();
    await client.query("INSERT INTO equipamentos(id,instituicao_id,hostname,tipo,patrimonio,serie) VALUES($1,$2,'PC-LOCADO','Locado','','SN-123'),($3,$2,'PC-LIXEIRA','Proprio','200',''),($4,$5,'PC-OUTRO','Proprio','300','')",[locado,a,deleted,outsider,b]);
    await client.query('UPDATE equipamentos SET excluido_em=now() WHERE id=$1',[deleted]);
    let inventory=(await client.query(inventoryCatalogSQL,[a])).rows;
    assert.deepEqual(inventory.map(x=>x.id).sort(),[e,locado].sort());
    assert.equal(inventory.find(x=>x.id===locado).patrimonio,'');
    assert.equal(inventory.find(x=>x.id===locado).tipo,'Locado');
    assert.ok(inventory.every(x=>x.resultado===null),'imported records are not automatically considered checked');
    const conference=randomUUID(),params=[a,locado,conference,u,'conferido','Conferido'];
    assert.equal((await client.query(inventoryConfirmSQL,params)).rowCount,1);
    assert.equal((await client.query(inventoryConfirmSQL,params)).rowCount,0);
    assert.equal((await client.query(inventoryConfirmSQL,[a,outsider,randomUUID(),u,'conferido','Conferido'])).rowCount,0);
    assert.equal((await client.query(inventoryConfirmSQL,[a,deleted,randomUUID(),u,'conferido','Conferido'])).rowCount,0);
    await client.query("UPDATE equipamentos SET hostname='PC-LOCADO-RENOMEADO' WHERE id=$1",[locado]);
    inventory=(await client.query(inventoryCatalogSQL,[a])).rows;
    const rented=inventory.find(x=>x.id===locado);
    assert.equal(rented.hostname,'PC-LOCADO-RENOMEADO');
    assert.equal(rented.resultado,'conferido');
    assert.equal(rented.conferencia_id,conference);
    assert.equal((await client.query("SELECT dados->>'hostname' AS original FROM operacoes WHERE id=$1",[conference])).rows[0].original,'PC-LOCADO');
    assert.equal((await client.query("SELECT count(*)::int AS n FROM equipamentos WHERE instituicao_id=$1",[a])).rows[0].n,3);
    assert.equal((await client.query('SELECT count(*)::int AS n FROM operacoes_auditoria WHERE operacao_id=$1',[conference])).rows[0].n,1);
  }finally{await client.query('ROLLBACK');await client.query('RESET search_path');await client.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');await client.end();}
});
