import { setTimeout as delay } from 'node:timers/promises';

// Uma conexão e uma transação por etapa. SET LOCAL também funciona em poolers
// de transação; rollback libera locks e evita etapas parcialmente aplicadas.
const retryable = new Set(['55P03','40P01','40001','57014','08000','08003','08006','57P01','ECONNRESET','ETIMEDOUT']);
const LOCK_KEY=734910215;
const unwrap = sql => sql.replace(/^BEGIN;[ \t]*$/im,'').replace(/^COMMIT;[ \t]*$/im,'');

export async function startupStep(pool,name,sql,{tracked=false,maxAttempts=3}={}){
  for(let attempt=1;attempt<=maxAttempts;attempt++){
    let client,committed=false,broken=false;
    const started=Date.now();
    console.info('[startup] '+name+' ('+attempt+'/'+maxAttempts+')');
    try{
      client=await pool.connect();
      await client.query('BEGIN');
      await client.query("SET LOCAL lock_timeout = '8s'; SET LOCAL statement_timeout = '45s';");
      await client.query('SELECT pg_advisory_xact_lock($1)',[LOCK_KEY]);
      if(tracked&&(await client.query('SELECT 1 FROM techtag_schema_migrations WHERE nome=$1',[name])).rowCount){
        await client.query('COMMIT');committed=true;
        console.info('[startup] '+name+' já aplicada');
        return;
      }
      await client.query(unwrap(sql));
      if(tracked)await client.query('INSERT INTO techtag_schema_migrations(nome) VALUES($1)',[name]);
      await client.query('COMMIT');committed=true;
      console.info('[startup] '+name+' concluída em '+(Date.now()-started)+'ms');
      return;
    }catch(err){
      if(client&&!committed)try{await client.query('ROLLBACK')}catch{broken=true}
      console.error('[startup] '+name+' falhou ('+(err.code||err.name||'erro')+'): '+err.message);
      if(attempt>=maxAttempts||!retryable.has(err.code))throw err;
    }finally{if(client)client.release(broken?true:undefined)}
    await delay(400*attempt);
  }
}

export async function initMigrationLedger(pool){
  await startupStep(pool,'controle_migracoes',`
    CREATE TABLE IF NOT EXISTS techtag_schema_migrations(
      nome text PRIMARY KEY, aplicada_em timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE techtag_schema_migrations ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON techtag_schema_migrations FROM PUBLIC;
    DO $$ BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
        EXECUTE 'REVOKE ALL ON techtag_schema_migrations FROM anon';
      END IF;
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
        EXECUTE 'REVOKE ALL ON techtag_schema_migrations FROM authenticated';
      END IF;
    END $$;
  `);
}
