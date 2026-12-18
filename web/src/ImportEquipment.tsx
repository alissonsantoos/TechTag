import {useEffect,useRef,useState} from 'react';
import {api,type Registro,type Sessao} from './api';
import {options,show} from './fields';
const headers=['hostname','patrimonio','tipo_equipamento','tipo','status','marca','modelo','serie','numero_serie_desktop','localizacao','responsavel','contrato','monitores'];
const norm=(s:unknown)=>String(s??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
type Item={line:number;data:Record<string,unknown>;result:string;id:string};
const editable=(i:Item)=>!i.result||i.result.startsWith('Falha:');
const option=(k:string,v:unknown)=>options[k]?.find(o=>(norm(o)===norm(v)||norm(show(o,k))===norm(v)))||String(v??'').trim();
function csvCell(v:unknown){return '"'+String(v??'').replace(/^[\s]*[=+\-@]/,"'$&").replace(/"/g,'""')+'"'}
export function ImportEquipment({session,close,changed}:{session:Sessao;close:()=>void;changed:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),lock=useRef(false);
 const [items,setItems]=useState<Item[]>([]),[contracts,setContracts]=useState<Registro[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[page,setPage]=useState(0),[onlyPending,setOnlyPending]=useState(false);
 const [bulkType,setBulkType]=useState(''),[bulkCategory,setBulkCategory]=useState(''),[bulkContract,setBulkContract]=useState('');
 useEffect(()=>{dialog.current?.showModal()},[]);
 function cancel(){if(!lock.current&&(!items.some(editable)||window.confirm('Descartar os registros ainda não processados?')))close()}
 async function template(){try{const x=await import('xlsx');const sheet=x.utils.aoa_to_sheet([headers,['PC-001','PAT-001','Desktop','Proprio','em_uso','Dell','','','','TI','','','']]);const book=x.utils.book_new();x.utils.book_append_sheet(book,sheet,'Equipamentos');x.writeFile(book,'TechTag-modelo.xlsx')}catch(e){setError(String(e))}}
 async function load(files:File[]){
  if(lock.current||!files.length)return;lock.current=true;setBusy(true);setItems([]);setPage(0);setOnlyPending(false);setError('');setBulkContract('');setBulkType('');setBulkCategory('');
  try{
   if(files.length>100)throw Error('Selecione até 100 arquivos.');
   const raw:Record<string,unknown>[]=[];
   for(const file of files){
    if(file.size>20*1024*1024)throw Error('Limite de arquivo: 20 MB.');
    if(file.name.toLowerCase().endsWith('.json')){
     const json:unknown=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
     const list=Array.isArray(json)?json:[json];
     for(const row of list){if(!row||typeof row!=='object'||Array.isArray(row))throw Error('JSON inválido: '+file.name);raw.push(row as Record<string,unknown>)}
    }else{
     const x=await import('xlsx');const book=x.read(await file.arrayBuffer(),{type:'array',raw:true});const sheet=book.Sheets[book.SheetNames.find(n=>norm(n)==='inventario')||book.SheetNames[0]];if(!sheet)throw Error('Planilha vazia.');
     const matrix=x.utils.sheet_to_json<unknown[]>(sheet,{header:1,defval:'',raw:false,blankrows:false});const keys=(matrix.shift()||[]).map(v=>norm(v).replace(/\s+/g,'_'));
     if(!keys.includes('hostname'))throw Error('Use a planilha modelo: coluna hostname obrigatória.');
     if(new Set(keys.filter(Boolean)).size!==keys.filter(Boolean).length)throw Error('Existem colunas repetidas.');
     for(const row of matrix)if(row.some(v=>String(v??'').trim()))raw.push(Object.fromEntries(keys.map((k,i)=>[k,row[i]??''])));
    }
    if(raw.length>3000)throw Error('Importe até 3.000 registros por lote.');
   }
   if(!raw.length)throw Error('Nenhum equipamento encontrado.');
   const plan=await api<{assinatura:{contratos:boolean}}>('/api/saas/assinatura',session.token);
   const available=plan.assinatura?.contratos?(await api<Registro[]>('/api/contratos',session.token)).filter(c=>!c.tipo_contrato||c.tipo_contrato==='locacao'):[];
   setContracts(available);
   setItems(raw.map((record,index)=>{
    const v=Object.fromEntries(Object.entries(record).map(([k,val])=>[norm(k).replace(/\s+/g,'_'),val]));
    const data:Record<string,unknown>={};
    for(const k of headers.filter(k=>!['contrato','monitores'].includes(k)))data[k]=String(v[k]??'').trim();
    data.marca=String(v.marca||v.fabricante||'').trim();
    data.serie=String(v.serie||v.numero_de_serie||'').trim();
    data.tipo=option('tipo',v.tipo||v.propriedade);
    data.tipo_equipamento=option('tipo_equipamento',v.tipo_equipamento||v.categoria);
    data.status=option('status',v.status||v.situacao||'em_uso');
    const candidates=available.filter(c=>c.id===v.contrato_id||norm(c.numero)===norm(v.contrato||v.numero_contrato)&&!!norm(v.contrato||v.numero_contrato));
    data.contrato_id=candidates.length===1?candidates[0].id:null;
    data.monitores=Array.isArray(v.monitores)?v.monitores.map(m=>String(m).trim()).filter(Boolean):String(v.monitores??'').split(/[;\n]/).map(s=>s.trim()).filter(Boolean);
    return {line:index+1,data,result:'',id:crypto.randomUUID()};
   }));
  }catch(e){setError(e instanceof Error?e.message:String(e))}finally{lock.current=false;setBusy(false)}
 }
 function edit(id:string,k:string,value:string){setItems(old=>old.map(i=>i.id===id&&editable(i)?{...i,result:'',data:{...i.data,[k]:value}}:i))}
 function apply(){setItems(old=>old.map(i=>{if(!editable(i))return i;const data={...i.data};if(bulkType&&!data.tipo)data.tipo=bulkType;if(bulkCategory&&!data.tipo_equipamento)data.tipo_equipamento=bulkCategory;if(bulkContract&&data.tipo==='Locado'&&!data.contrato_id)data.contrato_id=bulkContract;return {...i,data,result:''}}))}
 async function submit(){
  if(lock.current)return;const pending=items.filter(editable);if(!pending.length)return;
  lock.current=true;setBusy(true);setError('');
  try{
   for(let n=0;n<pending.length;n+=100){
    const batch=pending.slice(n,n+100);
    try{
     const results=await api<{id:string;result:string}[]>('/api/equipamentos/importacao?modo=inventario',session.token,batch.map(i=>({id:i.id,data:i.data,atualizar:false})));
     if(!Array.isArray(results))throw Error('Resposta inválida da importação.');
     const map=new Map(results.map(r=>[r.id,r.result]));
     setItems(old=>old.map(i=>map.has(i.id)?{...i,result:map.get(i.id)!}:i));
    }catch(e){setError('Processamento interrompido. Você pode tentar novamente sem duplicar os cadastros. '+String(e));break;}
   }
  }finally{lock.current=false;setBusy(false);changed()}
 }
 function exportResult(){const csv=[['Linha','Hostname','Patrimônio','Série','Resultado'],...items.map(i=>[i.line,i.data.hostname,i.data.patrimonio,i.data.serie||i.data.numero_serie_desktop,i.result||'Pendente'])].map(r=>r.map(csvCell).join(';')).join('\r\n');const u=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='TechTag-resultado-importacao.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
 const pending=items.filter(editable).length,created=items.filter(i=>i.result==='Importado').length,existing=items.filter(i=>i.result==='Já cadastrado').length,review=items.length-pending-created-existing;
 const visible=onlyPending?items.filter(editable):items, current=Math.min(page,Math.max(0,Math.ceil(visible.length/50)-1));
 return <dialog ref={dialog} onCancel={e=>{e.preventDefault();cancel()}} style={{width:'min(1100px, 95vw)',maxWidth:'95vw'}}><div className="editor-head"><h2>Importar equipamentos</h2><button disabled={busy} onClick={cancel} aria-label="Fechar">×</button></div>
 <p>Excel, CSV ou JSON do coletor. Cadastre automaticamente os novos equipamentos; os já identificados por hostname, patrimônio ou série não serão alterados. Até 3.000 por lote, respeitando o limite do plano.</p>
 <div className="ops-actions"><button disabled={busy} onClick={()=>void template()}>Baixar planilha modelo</button><label className="ops-field">Arquivos de equipamentos<input aria-label="Arquivos de equipamentos" type="file" multiple accept=".xlsx,.csv,.json,application/json" disabled={busy} onChange={e=>{void load(Array.from(e.target.files||[]));e.target.value=''}}/></label></div>
 {error&&<p className="error" role="alert">{error}</p>}
 {!!items.length&&<><p role="status">{busy?'Processando… ':''}{items.length} registros · {created} cadastrados · {existing} já cadastrados · {pending} pendentes · {review} para revisar</p>
 <div className="ops-form"><h4>Completar dados ausentes em lote</h4><p>Um equipamento novo deve ter categoria, propriedade e patrimônio (próprio) ou contrato de locação (locado). Não inventamos esses dados. A situação padrão é Em uso; ajuste se necessário.</p>
 <div className="ops-fields"><label className="ops-field">Propriedade<select value={bulkType} disabled={busy} onChange={e=>setBulkType(e.target.value)}><option value="">Manter</option>{options.tipo.map(o=><option key={o} value={o}>{show(o,'tipo')}</option>)}</select></label>
 <label className="ops-field">Categoria<select value={bulkCategory} disabled={busy} onChange={e=>setBulkCategory(e.target.value)}><option value="">Manter</option>{options.tipo_equipamento.map(o=><option key={o}>{o}</option>)}</select></label>
 <label className="ops-field">Contrato para locados<select value={bulkContract} disabled={busy} onChange={e=>setBulkContract(e.target.value)}><option value="">Manter</option>{contracts.map(c=><option key={c.id} value={c.id}>{String(c.numero)} · {String(c.fornecedor)}</option>)}</select></label>
 <div className="ops-actions"><button disabled={busy} onClick={apply}>Preencher campos vazios</button></div></div></div>
 <div className="ops-actions"><label><input type="checkbox" checked={onlyPending} onChange={e=>{setOnlyPending(e.target.checked);setPage(0)}}/> Apenas pendentes</label><button disabled={busy} onClick={exportResult}>Exportar resultado (CSV)</button></div>
 <div className="tablewrap" style={{maxHeight:350,overflow:'auto'}}><table><thead><tr><th>Equipamento / série</th><th>Propriedade</th><th>Categoria</th><th>Patrimônio / contrato</th><th>Situação</th><th>Resultado</th></tr></thead><tbody>{visible.slice(current*50,(current+1)*50).map(i=><tr key={i.id}><td><strong>{String(i.data.hostname||'Sem hostname')}</strong><small className="ops-ref">{String(i.data.serie||i.data.numero_serie_desktop||'Sem série')}</small></td><td><select aria-label={'Propriedade '+i.line} disabled={busy||!editable(i)} value={String(i.data.tipo??'')} onChange={e=>edit(i.id,'tipo',e.target.value)}><option value="">Selecione</option>{options.tipo.map(o=><option key={o} value={o}>{show(o,'tipo')}</option>)}</select></td><td><select aria-label={'Categoria '+i.line} disabled={busy||!editable(i)} value={String(i.data.tipo_equipamento??'')} onChange={e=>edit(i.id,'tipo_equipamento',e.target.value)}><option value="">Selecione</option>{options.tipo_equipamento.map(o=><option key={o}>{o}</option>)}</select></td><td>{i.data.tipo==='Locado'?<select aria-label={'Contrato '+i.line} value={String(i.data.contrato_id??'')} disabled={busy||!editable(i)} onChange={e=>edit(i.id,'contrato_id',e.target.value)}><option value="">Selecione contrato</option>{contracts.map(c=><option key={c.id} value={c.id}>{String(c.numero)}</option>)}</select>:<input aria-label={'Patrimônio '+i.line} value={String(i.data.patrimonio??'')} disabled={busy||!editable(i)} maxLength={20} placeholder="Patrimônio" onChange={e=>edit(i.id,'patrimonio',e.target.value)}/>}</td><td><select aria-label={'Situação '+i.line} disabled={busy||!editable(i)} value={String(i.data.status)} onChange={e=>edit(i.id,'status',e.target.value)}>{options.status.map(o=><option key={o} value={o}>{show(o,'status')}</option>)}</select></td><td>{i.result||'Aguardando processamento'}</td></tr>)}</tbody></table></div>
 <div className="ops-actions ops-pagination"><button disabled={!current} onClick={()=>setPage(current-1)}>Anterior</button><span>Página {current+1} de {Math.max(1,Math.ceil(visible.length/50))}</span><button disabled={(current+1)*50>=visible.length} onClick={()=>setPage(current+1)}>Próxima</button></div></>}
 <div className="editor-footer"><button disabled={busy} onClick={cancel}>Fechar</button><button className="primary compact" disabled={busy||!pending} onClick={()=>void submit()}>{busy?'Processando…':'Processar '+pending+' registros'}</button></div></dialog>
}
