const serialPlaceholders=new Set(['','0','none','n/a','na','unknown','not applicable','not specified','no serial number','default string','system serial number','to be filled by o.e.m.','to be filled by oem','não informado','nao informado','123456789']);
export const identity=v=>String(v??'').trim().toLowerCase();
export const serial=v=>{const s=identity(v);return serialPlaceholders.has(s)?'':s};
export async function identifyInventoryImport(c,tenant,data){
 const host=identity(data.hostname),pat=identity(data.patrimonio),serials=[...new Set([serial(data.serie),serial(data.numero_serie_desktop)].filter(Boolean))];
 const matches=(await c.query("SELECT id,hostname,patrimonio,serie,numero_serie_desktop,excluido_em FROM equipamentos WHERE instituicao_id=$1 AND (lower(trim(hostname))=$2 OR ($3<>'' AND lower(trim(patrimonio))=$3) OR lower(trim(serie))=ANY($4::text[]) OR lower(trim(numero_serie_desktop))=ANY($4::text[])) LIMIT 2",[tenant,host,pat,serials])).rows;
 if(matches.length>1)return {result:'Revisar: identificadores correspondem a equipamentos diferentes'};
 if(!matches.length)return null;
 const match=matches[0],storedSerials=[serial(match.serie),serial(match.numero_serie_desktop)].filter(Boolean);
 if(match.excluido_em)return {result:'Na lixeira: '+match.hostname,equipamento_id:match.id};
 if((pat&&identity(match.patrimonio)&&pat!==identity(match.patrimonio))||(serials.length&&storedSerials.length&&!serials.some(s=>storedSerials.includes(s))))return {result:'Revisar: patrimônio ou série divergente de '+match.hostname,equipamento_id:match.id};
 return {result:'Já cadastrado',equipamento_id:match.id};
}
