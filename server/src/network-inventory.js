import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {z} from 'zod';
import {assinatura,acessoAtivo} from './saas.js';
import {identifyInventoryImport,serial} from './inventory-import.js';

const fail=(status,message)=>Object.assign(new Error(message),{status});
export const networkAllowed=a=>acessoAtivo(a)&&['professional','enterprise'].includes(a.codigo);
const hash=s=>createHash('sha256').update(s).digest('hex');
const token=prefix=>prefix+randomBytes(32).toString('hex');
function bearer(req,prefix){
 const raw=req.headers.authorization||'';
 if(!new RegExp('^Bearer '+prefix+'[a-f0-9]{64}$').test(raw))throw fail(401,'Credencial de integração inválida.');
 return hash(raw.slice(7));
}
const name=z.string().trim().min(1).max(160);
const uuid=z.string().uuid();
const host=z.string().trim().toLowerCase().min(1).max(63).regex(/^[a-z0-9][a-z0-9_-]*$/);
const domain=z.string().trim().toLowerCase().min(1).max(253).regex(/^[a-z0-9][a-z0-9.-]*$/);
const short=z.string().trim().max(200).optional();
const common={hostname:host,dominio:domain,os:short};
export const agentSchema=z.object({...common,serie:short,marca:short,modelo:short,processador:short,ram_mib:z.number().int().min(0).max(16777216).optional(),discos:z.array(z.object({nome:name,gb:z.number().min(0).max(1000000)}).strict()).max(32).optional(),ips:z.array(z.string().ip()).max(32).optional(),macs:z.array(z.string().regex(/^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i)).max(32).optional(),versao:short}).strict();
export const directorySchema=z.object({...common,ad_guid:uuid}).strict();
const inviteSchema=z.object({tipo:z.enum(['agent','directory']),nome:name,max_usos:z.number().int().min(1).max(100)}).strict();
const enrollSchema=z.object({instalacao_id:uuid,segredo:z.string().regex(/^tt_dev_[a-f0-9]{64}$/),nome:name}).strict();
async function tx(pool,fn){
 const db=await pool.connect();
 try{await db.query('BEGIN');const r=await fn(db);await db.query('COMMIT');return r;}
 catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
async function entitlement(db,id,lock=false){
 if(lock)await db.query('SELECT id FROM instituicoes WHERE id=$1 FOR UPDATE',[id]);
 const a=await assinatura(db,id);
 if(!networkAllowed(a))throw fail(403,'Inventário automático disponível nos planos Professional e Enterprise ativos.');
 return a;
}
async function linkCandidate(db,tenant,row,data){
 if(row.equipamento_id){
  const eq=(await db.query('SELECT excluido_em,serie,numero_serie_desktop FROM equipamentos WHERE id=$1 AND instituicao_id=$2',[row.equipamento_id,tenant])).rows[0];
  if(!eq||eq.excluido_em)return {id:row.equipamento_id,motivo:'Equipamento vinculado na lixeira; revise o cadastro.'};
  const known=[serial(eq.serie),serial(eq.numero_serie_desktop)].filter(Boolean);
  if(serial(data.serie)&&known.length&&!known.includes(serial(data.serie)))return {id:row.equipamento_id,motivo:'Série diferente do equipamento vinculado; revise.'};
  return {id:row.equipamento_id,motivo:null};
 }
 const r=await identifyInventoryImport(db,tenant,data);
 if(!r)return {id:null,motivo:null};
 if(r.result!=='Já cadastrado')return {id:null,motivo:r.result};
 const used=await db.query('SELECT 1 FROM rede_dispositivos WHERE instituicao_id=$1 AND equipamento_id=$2 AND id<>$3',[tenant,r.equipamento_id,row.id]);
 return used.rowCount?{id:null,motivo:'Equipamento já associado a outro dispositivo.'}:{id:r.equipamento_id,motivo:null};
}
export async function ingest(db,client,data,max){
 const tenant=client.instituicao_id,isAgent=client.tipo==='agent';
 const matches=(await db.query('SELECT * FROM rede_dispositivos WHERE instituicao_id=$1 AND ((dominio=$2 AND hostname=$3) OR ($4::uuid IS NOT NULL AND agente_id=$4) OR ($5::uuid IS NOT NULL AND ad_guid=$5)) LIMIT 2',[tenant,data.dominio,data.hostname,isAgent?client.id:null,isAgent?null:data.ad_guid])).rows;
 if(matches.length>1)return 'conflito';
 let row=matches[0];
 if(row&&((isAgent&&row.agente_id&&row.agente_id!==client.id)||(!isAgent&&row.ad_guid&&row.ad_guid!==data.ad_guid)))return 'conflito';
 if(!row){
  const count=(await db.query('SELECT count(*)::int n FROM rede_dispositivos WHERE instituicao_id=$1',[tenant])).rows[0].n;
  if(count>=max)return 'limite';
  row={id:randomUUID(),equipamento_id:null,dados:{},dados_ad:{}};
  await db.query('INSERT INTO rede_dispositivos(id,instituicao_id,hostname,dominio) VALUES($1,$2,$3,$4)',[row.id,tenant,data.hostname,data.dominio]);
 }
 // A connector cannot overwrite the hardware reported by an enrolled Windows agent.
 const merged=isAgent?data:{...data,...row.dados,hostname:data.hostname};
 const linked=await linkCandidate(db,tenant,row,merged);
 await db.query(isAgent?
  'UPDATE rede_dispositivos SET hostname=$2,dominio=$3,agente_id=$4,dados=$5,visto_agente_em=now(),equipamento_id=$6,motivo=$7 WHERE id=$1':
  'UPDATE rede_dispositivos SET hostname=$2,dominio=$3,ad_guid=$4,dados_ad=$5,visto_ad_em=now(),equipamento_id=$6,motivo=$7 WHERE id=$1',
  [row.id,data.hostname,data.dominio,isAgent?client.id:data.ad_guid,JSON.stringify(data),linked.id,linked.motivo]);
 return linked.motivo?'revisar':linked.id?'associado':'novo';
}
export function installNetworkInventory(app,pool,auth,asyncRoute){
 const route=fn=>asyncRoute(async(req,res)=>{
  try{await fn(req,res);}catch(e){
   if(e instanceof z.ZodError)return res.status(400).json({erro:'Dados de integração inválidos.'});
   if(e.status)return res.status(e.status).json({erro:e.message});
   if(e.code==='23505')return res.status(409).json({erro:'Identificador já utilizado. Revise a associação.'});
   throw e;
  }
 });
 const authorized=asyncRoute(async(req,res,next)=>{
  if(req.user.papel!=='admin')return res.status(403).json({erro:'Apenas administradores.'});
  if(!networkAllowed(await assinatura(pool,req.user.instituicao_id)))return res.status(403).json({erro:'Inventário automático disponível nos planos Professional e Enterprise ativos.'});
  next();
 });
 const tenant=req=>req.user.instituicao_id;
 app.get('/api/rede',auth,authorized,route(async(req,res)=>{
  const id=tenant(req);
  const [devices,clients,invites,equip]=await Promise.all([
   pool.query('SELECT d.*,e.hostname AS equipamento,e.excluido_em AS equipamento_excluido FROM rede_dispositivos d LEFT JOIN equipamentos e ON e.id=d.equipamento_id AND e.instituicao_id=d.instituicao_id WHERE d.instituicao_id=$1 ORDER BY d.hostname LIMIT 3000',[id]),
   pool.query('SELECT id,tipo,nome,criado_em,visto_em,revogado_em FROM rede_clientes WHERE instituicao_id=$1 ORDER BY criado_em DESC LIMIT 3100',[id]),
   pool.query('SELECT id,tipo,nome,usos,max_usos,criado_em,expira_em,revogado_em FROM rede_convites WHERE instituicao_id=$1 ORDER BY criado_em DESC LIMIT 100',[id]),
   pool.query('SELECT id,hostname,tipo,patrimonio FROM equipamentos WHERE instituicao_id=$1 AND excluido_em IS NULL ORDER BY hostname LIMIT 3000',[id])
  ]);
  res.set('Cache-Control','no-store').json({dispositivos:devices.rows,clientes:clients.rows,convites:invites.rows,equipamentos:equip.rows});
 }));
 app.post('/api/rede/convites',auth,authorized,route(async(req,res)=>{
  const p=inviteSchema.parse(req.body),id=tenant(req),secret=token('tt_enr_');
  const result=await tx(pool,async db=>{
   await entitlement(db,id,true);
   const active=(await db.query('SELECT count(*)::int n FROM rede_convites WHERE instituicao_id=$1 AND revogado_em IS NULL AND expira_em>now() AND usos<max_usos',[id])).rows[0].n;
   if(active>=20)throw fail(409,'Revogue ou utilize os códigos existentes antes de criar novos.');
   return (await db.query("INSERT INTO rede_convites(id,instituicao_id,hash,tipo,nome,max_usos,expira_em) VALUES($1,$2,$3,$4,$5,$6,now()+interval '24 hours') RETURNING id,expira_em",[randomUUID(),id,hash(secret),p.tipo,p.nome,p.tipo==='directory'?1:p.max_usos])).rows[0];
  });
  res.set('Cache-Control','no-store').status(201).json({...result,codigo:secret});
 }));
 for(const [path,table] of [['convites','rede_convites'],['clientes','rede_clientes']]){
  app.post('/api/rede/'+path+'/:id/revogar',auth,authorized,route(async(req,res)=>{
   const n=await tx(pool,async db=>{await entitlement(db,tenant(req),true);return (await db.query('UPDATE '+table+' SET revogado_em=now() WHERE id=$1 AND instituicao_id=$2',[uuid.parse(req.params.id),tenant(req)])).rowCount;});
   if(!n)throw fail(404,'Registro não encontrado.');res.json({ok:true});
  }));
 }
 app.post('/api/rede/inscrever',route(async(req,res)=>{
  const h=bearer(req,'tt_enr_'),p=enrollSchema.parse(req.body);
  await tx(pool,async db=>{
   const initial=(await db.query('SELECT instituicao_id FROM rede_convites WHERE hash=$1',[h])).rows[0];
   if(!initial)throw fail(401,'Código de instalação inválido.');
   const a=await entitlement(db,initial.instituicao_id,true);
   const i=(await db.query('SELECT * FROM rede_convites WHERE hash=$1 AND revogado_em IS NULL AND expira_em>now()',[h])).rows[0];
   if(!i)throw fail(401,'Código de instalação expirado ou revogado.');
   const existing=(await db.query('SELECT * FROM rede_clientes WHERE instituicao_id=$1 AND instalacao_id=$2',[i.instituicao_id,p.instalacao_id])).rows[0];
   if(existing){if(existing.hash===hash(p.segredo)&&existing.convite_id===i.id&&!existing.revogado_em)return;throw fail(409,'Instalação já registrada.');}
   if(i.usos>=i.max_usos)throw fail(409,'Código de instalação esgotado.');
   const n=(await db.query('SELECT count(*)::int n FROM rede_clientes WHERE instituicao_id=$1 AND tipo=$2 AND revogado_em IS NULL',[i.instituicao_id,i.tipo])).rows[0].n;
   if(n>=(i.tipo==='agent'?a.limite_equipamentos:3))throw fail(409,'Limite de integrações atingido.');
   await db.query('INSERT INTO rede_clientes(id,instituicao_id,convite_id,instalacao_id,hash,tipo,nome) VALUES($1,$2,$3,$4,$5,$6,$7)',[randomUUID(),i.instituicao_id,i.id,p.instalacao_id,hash(p.segredo),i.tipo,p.nome]);
   await db.query('UPDATE rede_convites SET usos=usos+1 WHERE id=$1',[i.id]);
  });res.json({ok:true});
 }));
 app.post('/api/rede/coletar',route(async(req,res)=>{
  const h=bearer(req,'tt_dev_');
  const result=await tx(pool,async db=>{
   const initial=(await db.query('SELECT instituicao_id FROM rede_clientes WHERE hash=$1 AND revogado_em IS NULL',[h])).rows[0];
   if(!initial)throw fail(401,'Instalação inválida ou revogada.');
   const a=await entitlement(db,initial.instituicao_id,true);
   const c=(await db.query('SELECT * FROM rede_clientes WHERE hash=$1 AND revogado_em IS NULL',[h])).rows[0];
   if(!c)throw fail(401,'Instalação inválida ou revogada.');
   const list=z.object({dispositivos:z.array(c.tipo==='agent'?agentSchema:directorySchema).min(1).max(c.tipo==='agent'?1:50)}).strict().parse(req.body).dispositivos;
   if(c.tipo==='agent'&&c.visto_em&&Date.now()-new Date(c.visto_em).getTime()<30000)throw fail(429,'Aguarde antes de enviar novamente.');
   const results=[];
   for(const d of list)results.push({hostname:d.hostname,resultado:await ingest(db,c,d,a.limite_equipamentos)});
   await db.query('UPDATE rede_clientes SET visto_em=now() WHERE id=$1',[c.id]);return results;
  });res.json({resultados:result});
 }));
 app.post('/api/rede/dispositivos/:id/vincular',auth,authorized,route(async(req,res)=>{
  const id=tenant(req),device=uuid.parse(req.params.id),eq=z.object({equipamento_id:uuid}).strict().parse(req.body).equipamento_id;
  await tx(pool,async db=>{
   await entitlement(db,id,true);
   const e=(await db.query('SELECT id FROM equipamentos WHERE id=$1 AND instituicao_id=$2 AND excluido_em IS NULL',[eq,id])).rows[0];
   if(!e)throw fail(404,'Equipamento não encontrado.');
   const r=await db.query('UPDATE rede_dispositivos SET equipamento_id=$1,motivo=NULL WHERE id=$2 AND instituicao_id=$3',[eq,device,id]);
   if(!r.rowCount)throw fail(404,'Dispositivo não encontrado.');
  });res.json({ok:true});
 }));
}
