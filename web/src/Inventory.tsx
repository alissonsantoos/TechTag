import React,{useEffect,useMemo,useState} from 'react';
import {api,type Sessao} from './api';
import {Icone} from './Icone';
import {show} from './fields';
import {Operations} from './Operations';
import {ImportEquipment} from './ImportEquipment';

type Result='conferido'|'divergencia'|'nao_localizado';
type Asset={id:string;hostname:string;tipo:string;tipo_equipamento:string;patrimonio:string;serie:string;marca:string;modelo:string;status:string;localizacao:string;responsavel:string;empresa_locadora:string;resultado:Result|null;conferido_em:string|null;observacoes:string|null};
type Draft={asset:Asset;id:string;result:Result;notes:string};
const labels:Record<Result,string>={conferido:'Conferido',divergencia:'Divergência',nao_localizado:'Não localizado'};
const date=(v:string|null)=>v?new Date(v).toLocaleString('pt-BR'): '—';
const value=(v:string|null|undefined)=>v||'—';
const tone=(r:Result|null)=>r==='conferido'?'concluido':r==='divergencia'||r==='nao_localizado'?'aberto':'arquivado';
const pageSize=50;
const message=(e:unknown)=>e instanceof Error?e.message:'Não foi possível consultar o inventário.';

export function Inventory({session,onEquipment}:{session:Sessao;onEquipment:()=>void}){
 const [view,setView]=useState<'assets'|'records'>('assets');
 if(session.usuario.papel!=='admin')return <section className="panel"><p>Esta área é reservada ao administrador.</p></section>;
 return <div className="ops-area inventory-area">
  <div className="op-hub-toolbar"><div className="op-hub-tabs inventory-tabs" role="group" aria-label="Seções de inventário">
   <button type="button" aria-pressed={view==='assets'} onClick={()=>setView('assets')}><Icone nome="monitor" tamanho={18}/> Equipamentos cadastrados</button>
   <button type="button" aria-pressed={view==='records'} onClick={()=>setView('records')}><Icone nome="arquivo" tamanho={18}/> Histórico de conferências</button>
  </div></div>
  {view==='records'?<Operations session={session} category="inventario"/>:<InventoryAssets session={session} onEquipment={onEquipment}/>}
 </div>;
}
function InventoryAssets({session,onEquipment}:{session:Sessao;onEquipment:()=>void}){
 const token=session.token;const [importOpen,setImportOpen]=useState(false);
 const [rows,setRows]=useState<Asset[]>([]),[busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[revision,setRevision]=useState(0);
 const [q,setQ]=useState(''),[ownership,setOwnership]=useState(''),[result,setResult]=useState(''),[page,setPage]=useState(0),[draft,setDraft]=useState<Draft|null>(null);
 useEffect(()=>{let active=true;setBusy(true);setError('');api<Asset[]>('/api/operacoes/inventario/cadastro',token).then(r=>{if(!Array.isArray(r))throw new Error('Resposta inválida do inventário.');if(active)setRows(r)}).catch(e=>{if(active)setError(message(e))}).finally(()=>{if(active)setBusy(false)});return()=>{active=false}},[token,revision]);
 const filtered=useMemo(()=>rows.filter(r=>(!ownership||r.tipo===ownership)&&(!result||(result==='pendente'?!r.resultado:r.resultado===result))&&[r.hostname,r.tipo_equipamento,r.patrimonio,r.serie,r.marca,r.modelo,r.localizacao,r.responsavel,r.empresa_locadora].some(v=>String(v??'').toLocaleLowerCase('pt-BR').includes(q.trim().toLocaleLowerCase('pt-BR')))),[rows,q,ownership,result]);
 const lastPage=Math.max(0,Math.ceil(filtered.length/pageSize)-1),current=Math.min(page,lastPage);
 const start=(asset:Asset)=>{setDraft({asset,id:crypto.randomUUID(),result:'conferido',notes:''});setNotice('');setError('');setTimeout(()=>document.querySelector('.inventory-confirm')?.scrollIntoView({block:'nearest',behavior:'smooth'}),50)};
 async function save(event:React.FormEvent){
  event.preventDefault();if(!draft||saving)return;setSaving(true);setNotice('');setError('');
  try{await api('/api/operacoes/inventario/conferir',token,{id:draft.id,equipamento_id:draft.asset.id,resultado:draft.result,observacoes:draft.notes.trim()});setNotice('Conferência registrada para '+draft.asset.hostname+'.');setDraft(null);setRevision(n=>n+1)}
  catch(e){setError(message(e))}finally{setSaving(false)}
 }
 async function exportInventory(format:'xlsx'|'csv'|'pdf'){
  setError('');
  const head=['Hostname','Categoria','Propriedade','Patrimônio','Número de série','Marca','Modelo','Localização','Responsável','Locadora','Situação','Conferência','Data da conferência','Observações'];
  const matrix=[head,...filtered.map(r=>[r.hostname,r.tipo_equipamento,show(r.tipo,'tipo'),r.patrimonio,r.serie,r.marca,r.modelo,r.localizacao,r.responsavel,r.empresa_locadora,show(r.status,'status'),r.resultado?labels[r.resultado]:'Sem conferência',r.conferido_em?date(r.conferido_em):'',r.observacoes].map(v=>String(v??'')))];
  const summary=[['Instituição',session.instituicao.nome],['Emitido em',new Date().toLocaleString('pt-BR')],['Pesquisa',q||'Todos'],['Propriedade',ownership?show(ownership,'tipo'):'Todas'],['Conferência',result==='pendente'?'Sem conferência':result?labels[result as Result]:'Todas'],['Quantidade no relatório',String(filtered.length)],['Próprios',String(filtered.filter(r=>r.tipo==='Proprio').length)],['Locados',String(filtered.filter(r=>r.tipo==='Locado').length)],['Conferidos',String(filtered.filter(r=>r.resultado==='conferido').length)],['Divergências',String(filtered.filter(r=>r.resultado==='divergencia').length)],['Não localizados',String(filtered.filter(r=>r.resultado==='nao_localizado').length)],['Sem conferência',String(filtered.filter(r=>!r.resultado).length)]];
  try{
   if(format==='xlsx'){
    const x=await import('xlsx'),book=x.utils.book_new(),sheet=x.utils.aoa_to_sheet(matrix);
    sheet['!cols']=head.map((_,i)=>({wch:i===13?40:i===0?24:22}));
    x.utils.book_append_sheet(book,x.utils.aoa_to_sheet(summary),'Resumo');x.utils.book_append_sheet(book,sheet,'Inventário');
    x.writeFile(book,'TechTag-inventario.xlsx');
   }else if(format==='csv'){
    const csv=matrix.map(row=>row.map(v=>'"'+v.replace(/^[\s]*[=+\-@]/,"'$&").replace(/"/g,'""')+'"').join(';')).join('\r\n');
    const u=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='TechTag-inventario.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
   }else{
    const w=window.open('','_blank','width=1200,height=800');if(!w)throw Error('Permita pop-ups para imprimir ou salvar em PDF.');w.opener=null;const doc=w.document;doc.title='TechTag — Relatório de inventário';
    const style=doc.createElement('style');style.textContent='@page{size:A4 landscape;margin:10mm}body{font:12px Arial;color:#183856}h1{font-size:22px}p{margin:4px 0}table{border-collapse:collapse;width:100%;margin-top:16px;table-layout:fixed}th,td{border:1px solid #c6d6e3;padding:5px;text-align:left;overflow-wrap:anywhere;font-size:9px}th{background:#eaf1fb}thead{display:table-header-group}tr{break-inside:avoid}';doc.head.append(style);
    const title=doc.createElement('h1');title.textContent='TechTag | Relatório de inventário';doc.body.append(title);
    for(const [key,val] of summary){const p=doc.createElement('p');p.textContent=key+': '+val;doc.body.append(p)}
    const table=doc.createElement('table'),thead=table.createTHead(),tbody=table.createTBody();matrix.forEach((row,index)=>{const tr=(index===0?thead:tbody).insertRow();row.forEach(value=>{const cell=doc.createElement(index===0?'th':'td');cell.textContent=value;tr.append(cell)})});doc.body.append(table);w.focus();w.print();
   }
  }catch(e){setError(message(e))}
 }
 const metrics=[['Total cadastrado',rows.length],['Próprios',rows.filter(r=>r.tipo==='Proprio').length],['Locados',rows.filter(r=>r.tipo==='Locado').length],['Sem conferência',rows.filter(r=>!r.resultado).length]];
 return <>
  <section className="panel inventory-intro"><div><h3>Inventário de equipamentos</h3><p>Lista sincronizada com o cadastro oficial, incluindo próprios e locados. A conferência não altera os dados do equipamento.</p></div><div className="ops-actions"><button className="primary compact" type="button" onClick={()=>setImportOpen(true)} disabled={saving||busy}>Importar equipamentos</button><button type="button" onClick={onEquipment} disabled={saving}><Icone nome="monitor" tamanho={18}/> Ir para Equipamentos</button></div></section>
  {importOpen&&<ImportEquipment session={session} close={()=>setImportOpen(false)} changed={()=>setRevision(n=>n+1)}/>}
  {!busy&&!error&&<div className="inventory-metrics">{metrics.map(([label,total])=><article className="panel" key={label}><small>{label}</small><strong>{total}</strong></article>)}</div>}
  <section className="panel ops-list">
   <div className="ops-heading ops-list-heading"><h3>Conferir ativos</h3><button type="button" onClick={()=>setRevision(v=>v+1)} disabled={busy||saving||!!draft}><Icone nome="transferir" tamanho={18}/> Atualizar</button></div>
   {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="success" role="status">{notice}</p>}
   {draft&&<form className="ops-form inventory-confirm" aria-label="Registrar conferência" onSubmit={save}>
    <h4>Conferir {draft.asset.hostname}</h4>
    <dl className="inventory-asset-summary"><div><dt>Propriedade</dt><dd>{show(draft.asset.tipo,'tipo')}</dd></div><div><dt>Patrimônio / série</dt><dd>{value(draft.asset.patrimonio)} / {value(draft.asset.serie)}</dd></div><div><dt>Localização</dt><dd>{value(draft.asset.localizacao)}</dd></div><div><dt>Responsável</dt><dd>{value(draft.asset.responsavel)}</dd></div></dl>
    <div className="ops-fields"><label className="ops-field">Resultado da conferência<select value={draft.result} disabled={saving} onChange={e=>setDraft({...draft,result:e.target.value as Result})}>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label className="ops-field ops-wide">Observações{draft.result!=='conferido'?' (obrigatório)':''}<textarea value={draft.notes} disabled={saving} maxLength={2800} required={draft.result!=='conferido'} onChange={e=>setDraft({...draft,notes:e.target.value})} placeholder="Registre a condição observada ou diferenças encontradas."/></label></div>
    <div className="ops-actions"><button type="button" disabled={saving} onClick={()=>{setDraft(null);setError('')}}>Cancelar</button><button type="submit" className="primary compact" disabled={saving}>{saving?'Registrando…':'Registrar conferência'}</button></div>
   </form>}
   <div className="ops-heading ops-toolbar inventory-filters">
    <div className="ops-search"><Icone nome="busca" tamanho={18}/><input aria-label="Pesquisar inventário" placeholder="Hostname, patrimônio, série, localização..." value={q} onChange={e=>{setQ(e.target.value);setPage(0)}}/></div>
    <label className="inventory-filter">Propriedade<select aria-label="Filtrar propriedade" value={ownership} onChange={e=>{setOwnership(e.target.value);setPage(0)}}><option value="">Todos</option><option value="Proprio">Próprio</option><option value="Locado">Locado</option></select></label>
    <label className="inventory-filter">Conferência<select aria-label="Filtrar conferência" value={result} onChange={e=>{setResult(e.target.value);setPage(0)}}><option value="">Todas</option><option value="pendente">Sem conferência</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   </div>
   <div className="ops-heading ops-toolbar"><div><h4>Relatório de inventário</h4><small>Exporta todos os {filtered.length} equipamentos dos filtros atuais, inclusive outras páginas.</small></div><div className="ops-actions"><button type="button" disabled={busy||!filtered.length} onClick={()=>void exportInventory('xlsx')}>Exportar Excel</button><button type="button" disabled={busy||!filtered.length} onClick={()=>void exportInventory('csv')}>Exportar CSV</button><button type="button" disabled={busy||!filtered.length} onClick={()=>void exportInventory('pdf')}>Imprimir / PDF</button></div></div>
   {busy?<p role="status">Carregando equipamentos cadastrados…</p>:!rows.length&&!error?<div className="ops-empty"><Icone nome="monitor" tamanho={28}/><strong>Nenhum equipamento cadastrado</strong><p>Cadastre os equipamentos uma única vez na área de Equipamentos.</p><button onClick={onEquipment}>Abrir Equipamentos</button></div>:rows.length>0?<><p className="inventory-count">{filtered.length} de {rows.length} equipamentos</p>
    <div className="tablewrap inventory-table"><table><thead><tr><th>Equipamento</th><th>Propriedade</th><th>Patrimônio / série</th><th>Localização / responsável</th><th>Cadastro</th><th>Última conferência</th><th>Ações</th></tr></thead><tbody>
     {filtered.slice(current*pageSize,(current+1)*pageSize).map(r=><tr key={r.id}><td><strong>{r.hostname}</strong><small className="ops-ref">{r.tipo_equipamento} · {[r.marca,r.modelo].filter(Boolean).join(' ')||'Modelo não informado'}</small></td><td><span className={'status '+(r.tipo==='Locado'?'blue':'green')}>{show(r.tipo,'tipo')}</span>{r.empresa_locadora&&r.tipo==='Locado'&&<small className="ops-ref">{r.empresa_locadora}</small>}</td><td>{value(r.patrimonio)}<small className="ops-ref">Série: {value(r.serie)}</small></td><td>{value(r.localizacao)}<small className="ops-ref">{value(r.responsavel)}</small></td><td>{show(r.status,'status')}</td><td><span className={'ops-status ops-status-'+tone(r.resultado)}>{r.resultado?labels[r.resultado]:'Sem conferência'}</span>{r.conferido_em&&<small className="ops-ref" title={r.observacoes||''}>{date(r.conferido_em)}</small>}</td><td><button disabled={saving||!!draft} type="button" aria-label={'Conferir '+r.hostname} onClick={()=>start(r)}><Icone nome="check" tamanho={16}/> Conferir</button></td></tr>)}
    </tbody></table>{!filtered.length&&<div className="ops-empty"><strong>Nenhum equipamento corresponde aos filtros.</strong><button onClick={()=>{setQ('');setOwnership('');setResult('');setPage(0)}}>Limpar filtros</button></div>}</div>
    <div className="ops-actions ops-pagination"><button disabled={current===0} onClick={()=>setPage(current-1)}>Anterior</button><span>Página {current+1} de {lastPage+1}</span><button disabled={current>=lastPage} onClick={()=>setPage(current+1)}>Próxima</button></div></>:null}
  </section>
 </>;
}
