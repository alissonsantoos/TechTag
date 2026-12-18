import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import pg from 'pg';

const url=process.env.TEST_OPERATIONS_DATABASE_URL;
test('Tipos de contratos: migração aditiva e vínculos de locação', {skip:!url}, async()=>{
 const c=new pg.Client({connectionString:url}),schema='techtag_contract_'+randomUUID().replace(/-/g,'');
 await c.connect();
 try{
  await c.query('CREATE SCHEMA '+schema);
  await c.query('SET search_path TO '+schema);
  await c.query((await readFile(new URL('../sql/supabase.sql',import.meta.url),'utf8')).replace('CREATE EXTENSION IF NOT EXISTS pgcrypto;',''));
  const a=randomUUID(),old=randomUUID(),service=randomUUID(),e=randomUUID();
  await c.query("INSERT INTO instituicoes(id,nome,tipo) VALUES($1,'A','profissional')",[a]);
  await c.query("INSERT INTO contratos(id,instituicao_id,fornecedor,numero,data_inicio,data_vencimento) VALUES($1,$2,'Empresa','CTR1','2026-01-01','2027-01-01')",[old,a]);
  await c.query("INSERT INTO equipamentos(id,instituicao_id,hostname,tipo,contrato_id) VALUES($1,$2,'PC1','Locado',$3)",[e,a,old]);
  const migration=await readFile(new URL('../sql/migrations/007_contract_types.sql',import.meta.url),'utf8');
  await c.query(migration);await c.query(migration);
  assert.equal((await c.query('SELECT tipo_contrato FROM contratos WHERE id=$1',[old])).rows[0].tipo_contrato,'locacao');
  await c.query("INSERT INTO contratos(id,instituicao_id,fornecedor,numero,data_inicio,data_vencimento,tipo_contrato) VALUES($1,$2,'Empresa','CTR2','2026-01-01','2027-01-01','prestacao_servicos')",[service,a]);
  await assert.rejects(c.query("UPDATE contratos SET tipo_contrato='manutencao' WHERE id=$1",[old]),/CONTRATO_LOCACAO_VINCULADO/);
  await assert.rejects(c.query("UPDATE equipamentos SET contrato_id=$1 WHERE id=$2",[service,e]),/CONTRATO_NAO_LOCACAO/);
  await assert.rejects(c.query("INSERT INTO equipamentos(instituicao_id,hostname,tipo,contrato_id) VALUES($1,'PC2','Locado',$2)",[a,service]),/CONTRATO_NAO_LOCACAO/);
  await assert.rejects(c.query("UPDATE contratos SET tipo_contrato='invalido' WHERE id=$1",[service]),{code:'23514'});
  await c.query("UPDATE contratos SET tipo_contrato='suporte' WHERE id=$1",[service]);
  assert.equal((await c.query('SELECT tipo_contrato FROM contratos WHERE id=$1',[service])).rows[0].tipo_contrato,'suporte');
 }finally{await c.query('ROLLBACK');await c.query('RESET search_path');await c.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');await c.end();}
});
