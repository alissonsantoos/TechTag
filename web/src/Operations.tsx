import React,{useEffect,useState} from 'react';
import {api,type Sessao} from './api';
import {categories,specs,statusLabels,brl,displayDate,fieldText,initialDraft,payload,recordText,maskDate,maskDocument,refLabels,type Category,type Draft,type Ref,type Catalog,type Results,type OpsRow,type Summary} from './operations-shared';
import './operations.css';
const errorText=(e:unknown)=>e instanceof Error?e.message:'Não foi possível concluir.';
const root='/api/operacoes';
const esc=(v:unknown)=>'"'+String(v??'').replace(/^[\s]*[=+\-@]/,"'$&").replace(/"/g,'""')+'"';
function exportPage(rows:OpsRow[],cat:Category){
  const s=specs[cat],csv=[['Título','Referência','Estado','Prazo','Valor (centavos)',...s.fields.map(f=>f.label)],...rows.map(r=>[r.titulo,r.referencia,statusLabels[r.estado],displayDate(r.prazo),r.valor_centavos,...s.fields.map(f=>fieldText(r,f))])].map(r=>r.map(esc).join(';')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='TechTag-'+cat+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function print(r:OpsRow){
  const w=window.open('','_blank','width=800,height=700');
  if(!w)throw new Error('Permita a abertura da janela para imprimir.');
  w.opener=null;w.document.title='TechTag — '+r.titulo;
  const h=w.document.createElement('h1');h.textContent='TechTag | '+specs[r.categoria].label;
  const pre=w.document.createElement('pre');pre.style.cssText='white-space:pre-wrap;font:14px/1.65 Arial,sans-serif';pre.textContent=recordText(r);
  w.document.body.style.cssText='padding:36px;color:#14233b;font-family:Arial,sans-serif';w.document.body.append(h,pre);w.print();
}
function RefPicker({type,token,value,onChange}:{type:Ref;token:string;value:string;onChange:(v:string)=>void}){
  const [search,setSearch]=useState(''),[data,setData]=useState<Catalog>({itens:[],mais:false}),[error,setError]=useState('');
  useEffect(()=>{let live=true;setError('');const timer=setTimeout(()=>api<Catalog>(root+'/catalogo?tipo='+type+'&q='+encodeURIComponent(search),token).then(r=>{if(live)setData(r)}).catch(e=>{if(live)setError(errorText(e))}),250);return()=>{live=false;clearTimeout(timer)}},[type,token,search]);
  return <div className="ops-field"><label>{refLabels[type]}</label><input aria-label={'Pesquisar '+refLabels[type]} value={search} onChange={e=>{setSearch(e.target.value);onChange('')}} placeholder="Pesquisar pelo nome ou número"/><select required aria-label={refLabels[type]} value={value} onChange={e=>onChange(e.target.value)}><option value="">Selecione</option>{data.itens.map(r=><option key={r.id} value={r.id}>{r.nome}</option>)}</select>{data.mais&&<small>Refine a pesquisa para ver mais opções.</small>}{error&&<small role="alert">{error}</small>}</div>;
}
export function OperationsSummary({token,onOpen}:{token:string;onOpen:()=>void}){
  const [data,setData]=useState<Summary|null>(null),[error,setError]=useState('');
  useEffect(()=>{let live=true;api<Summary>(root+'/resumo',token).then(v=>{if(live)setData(v)}).catch(e=>{if(live)setError(errorText(e))});return()=>{live=false}},[token]);
  if(error)return <section className="panel ops-summary"><p>{error}</p></section>;
  if(!data)return <p>Carregando indicadores operacionais…</p>;
  const metrics=[['Manutenções abertas',data.manutencoes_abertas],['Licenças a vencer / vencidas',data.licencas_alerta],['Garantias a vencer / vencidas',data.garantias_alerta],['Termos pendentes',data.termos_pendentes],['Prazos em atraso',data.atrasados],['Aquisições registradas',brl(data.aquisicoes_centavos)],['Manutenções concluídas (custos)',brl(data.manutencao_centavos)]];
  return <section className="panel ops-summary"><div className="ops-heading"><h3>Indicadores operacionais</h3><button onClick={onOpen}>Abrir gestão operacional</button></div><div className="ops-metrics">{metrics.map(([k,v])=><article key={k}><small>{k}</small><strong>{v}</strong></article>)}</div>{data.localizacoes.length>0&&<><h4>Ativos por localização (até 20)</h4><div className="ops-bars">{data.localizacoes.map(r=><div key={r.localizacao}><span>{r.localizacao}</span><progress value={r.total} max={Math.max(...data.localizacoes.map(x=>x.total))}/><strong>{r.total}</strong></div>)}</div></>}</section>;
}
export function Operations({session}:{session:Sessao}){
  const admin=session.usuario.papel==='admin',token=session.token;
  const [cat,setCat]=useState<Category>(admin?'manutencao':'termo'),[page,setPage]=useState(0),[search,setSearch]=useState(''),[data,setData]=useState<Results>({itens:[],mais:false}),[loading,setLoading]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[version,setVersion]=useState(0);
  const [draft,setDraft]=useState<Draft|null>(null),[editing,setEditing]=useState<OpsRow|null>(null),[refs,setRefs]=useState<Partial<Record<Ref,string>>>({});
  const [detail,setDetail]=useState<OpsRow|null>(null),[audit,setAudit]=useState<string[]>([]);
  const spec=specs[cat];
  useEffect(()=>{let live=true;setLoading(true);setError('');setData({itens:[],mais:false});const timer=setTimeout(()=>api<Results>(root+'?categoria='+cat+'&pagina='+page+'&q='+encodeURIComponent(search),token).then(r=>{if(live)setData(r)}).catch(e=>{if(live)setError(errorText(e))}).finally(()=>{if(live)setLoading(false)}),200);return()=>{live=false;clearTimeout(timer)}},[cat,page,search,token,version]);
  function switchCat(v:Category){setCat(v);setPage(0);setSearch('');setDraft(null);setDetail(null);setNotice('');setAudit([]);}
  function start(row?:OpsRow){setEditing(row??null);setDraft(initialDraft(cat,row));setRefs({});setDetail(null);setNotice('');}
  async function save(e:React.FormEvent){e.preventDefault();if(!draft||saving)return;setSaving(true);setError('');try{const body=payload(cat,draft,refs,!!editing);const result=await api<{destinatario_vinculado?:boolean}>(root+(editing?'/'+editing.id:''),token,body,editing?'PATCH':'POST');setDraft(null);setNotice(cat==='termo'&&!result.destinatario_vinculado?'Termo emitido sem conta vinculada. Entregue uma cópia ao responsável; não há aceite eletrônico disponível.':'Registro salvo.');setVersion(v=>v+1);}catch(e){setError(errorText(e))}finally{setSaving(false)}}
  async function action(row:OpsRow,acao:string){if(!window.confirm(acao==='aceitar'?'Confirma que leu e aceita a declaração e a condição registradas neste termo?':'Confirma esta alteração de estado?'))return;setSaving(true);setError('');try{await api(root+'/'+row.id+'/acao',token,{acao,confirmacao:true});setNotice('Estado atualizado.');setDetail(null);setVersion(v=>v+1)}catch(e){setError(errorText(e))}finally{setSaving(false)}}
  async function importInventory(files:FileList|null){if(!files?.length||saving)return;setSaving(true);setError('');try{
    if(files.length>100)throw new Error('Selecione até 100 arquivos por lote.');
    const seen:unknown[]=[];
    for(const f of Array.from(files)){if(f.size>200000)throw new Error('Arquivo grande demais: '+f.name);const value:unknown=JSON.parse((await f.text()).replace(/^\uFEFF/,''));if(Array.isArray(value))seen.push(...value);else seen.push(value);if(seen.length>100)throw new Error('O lote comporta até 100 computadores.');}
    const r=await api<{importados:number;duplicados:number}>(root+'/inventario/importar',token,seen);
    setNotice(r.importados+' conferências criadas; '+r.duplicados+' hostnames já pendentes. Revise antes de incluir no inventário oficial.');setVersion(v=>v+1);
  }catch(e){setError(errorText(e))}finally{setSaving(false)}}
  async function readAudit(r:OpsRow){setAudit([]);try{const v=await api<{acao:string;usuario_id:string;criado_em:string;posterior:{estado:string}}[]>(root+'/'+r.id+'/auditoria',token);setAudit(v.map(x=>new Date(x.criado_em).toLocaleString('pt-BR')+' · '+x.acao+' · '+statusLabels[x.posterior.estado]+' · '+x.usuario_id))}catch(e){setError(errorText(e))}}
  return <div className="ops-area">
    {admin&&<OperationsSummary key={version} token={token} onOpen={()=>{setDraft(null);setDetail(null)}}/>}
    <section className="panel">
      <nav className="ops-tabs" aria-label="Gestão operacional">{(admin?categories:['termo'] as Category[]).map(c=><button type="button" key={c} disabled={saving} aria-pressed={cat===c} onClick={()=>switchCat(c)}>{specs[c].label}</button>)}</nav>
      <div className="ops-heading"><h3>{spec.label}</h3>{admin&&<button className="primary" onClick={()=>start()} disabled={saving}>Novo registro</button>}</div>
      {cat==='inventario'&&<><p>Conferência manual ou importação de inventários coletados em computadores Windows autorizados. A importação não cadastra equipamentos automaticamente.</p>{admin&&<label className="ops-field">Importar arquivos JSON do coletor (até 100)<input type="file" accept=".json,application/json" multiple disabled={saving} onChange={e=>{void importInventory(e.target.files);e.target.value=''}}/></label>}</>}
      {cat==='patrimonio'&&<p>Estimativa linear informativa; não é um cálculo fiscal ou contábil oficial.</p>}
      {cat==='termo'&&<p>O aceite é vinculado à conta TechTag do responsável, se houver. Não é assinatura digital certificada.</p>}
      {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="success" role="status">{notice}</p>}
      {draft&&<form className="ops-form" onSubmit={save}><h4>{editing?'Editar registro':'Novo registro'}</h4><div className="ops-fields">
        <label className="ops-field">Título<input required maxLength={160} value={draft.titulo??''} onChange={e=>setDraft({...draft,titulo:e.target.value})}/></label>
        {!editing&&(spec.refs??[]).map(ref=><RefPicker key={ref} type={ref} token={token} value={refs[ref]??''} onChange={v=>setRefs(old=>({...old,[ref]:v}))}/>)}
        {spec.date&&<label className="ops-field">{spec.date}<input placeholder="DD/MM/AAAA" inputMode="numeric" value={draft.prazo??''} onChange={e=>setDraft({...draft,prazo:maskDate(e.target.value)})}/></label>}
        {spec.value&&<label className="ops-field">{spec.value}<input required={cat==='patrimonio'} inputMode="decimal" placeholder="0,00" value={draft.valor_centavos??''} onChange={e=>setDraft({...draft,valor_centavos:e.target.value})}/></label>}
        {spec.fields.map(f=><label className={'ops-field '+(f.kind==='long'?'ops-wide':'')} key={f.key}>{f.label}{f.kind==='choice'?<select required={f.required} value={draft[f.key]??''} onChange={e=>setDraft({...draft,[f.key]:e.target.value})}>{f.choices?.map(v=><option key={v}>{v}</option>)}</select>:f.kind==='long'?<textarea required={f.required} maxLength={3000} value={draft[f.key]??''} onChange={e=>setDraft({...draft,[f.key]:e.target.value})}/>:<input required={f.required} inputMode={f.kind==='money'?'decimal':f.kind==='date'||f.kind==='number'?'numeric':undefined} placeholder={f.kind==='date'?'DD/MM/AAAA':f.kind==='money'?'0,00':undefined} value={draft[f.key]??''} onChange={e=>setDraft({...draft,[f.key]:f.kind==='date'?maskDate(e.target.value):f.key==='documento'?maskDocument(e.target.value):e.target.value})}/>}</label>)}
      </div><div className="ops-actions"><button type="submit" className="primary" disabled={saving}>{saving?'Salvando…':'Salvar'}</button><button type="button" disabled={saving} onClick={()=>setDraft(null)}>Cancelar</button></div></form>}
      <div className="ops-heading"><input aria-label="Pesquisar operações" placeholder="Pesquisar título ou referência" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);setDetail(null)}}/><button disabled={!data.itens.length||loading} onClick={()=>exportPage(data.itens,cat)}>Exportar página CSV</button><button onClick={()=>setVersion(v=>v+1)}>Atualizar</button></div>
      {loading?<p>Carregando…</p>:<div className="tablewrap"><table><thead><tr><th>Título / referência</th><th>Estado</th><th>Prazo</th><th>Valor</th><th>Ações</th></tr></thead><tbody>{data.itens.map(r=><tr key={r.id}><td><strong>{r.titulo}</strong><small className="ops-ref">{r.referencia}</small></td><td>{statusLabels[r.estado]}</td><td>{displayDate(r.prazo)}</td><td>{r.valor_centavos==null?'—':brl(r.valor_centavos)}</td><td><button onClick={()=>{setDetail(r);setAudit([])}}>Visualizar</button></td></tr>)}</tbody></table>{!data.itens.length&&<p>Nenhum registro nesta página.</p>}</div>}
      <div className="ops-actions"><button disabled={page===0||loading} onClick={()=>{setPage(p=>p-1);setDetail(null)}}>Anterior</button><span>Página {page+1}</span><button disabled={!data.mais||loading} onClick={()=>{setPage(p=>p+1);setDetail(null)}}>Próxima</button></div>
      {detail&&<section className="ops-detail"><div className="ops-heading"><h4>{detail.titulo}</h4><button onClick={()=>setDetail(null)}>Fechar</button></div><p>{detail.referencia}</p><dl>{spec.fields.map(f=><React.Fragment key={f.key}><dt>{f.label}</dt><dd>{fieldText(detail,f)}</dd></React.Fragment>)}{detail.valor_estimado_centavos!=null&&<><dt>Valor residual estimado hoje</dt><dd>{brl(detail.valor_estimado_centavos)}</dd></>}{detail.aceite_em&&<><dt>Aceite</dt><dd>{detail.aceite_por} · {new Date(detail.aceite_em).toLocaleString('pt-BR')}</dd></>}</dl><div className="ops-actions"><button onClick={()=>{try{print(detail)}catch(e){setError(errorText(e))}}}>Imprimir / salvar PDF</button>{admin&&<button onClick={()=>void readAudit(detail)}>Auditoria</button>}{detail.estado==='aberto'&&<>{admin&&cat!=='termo'&&<button disabled={saving} onClick={()=>start(detail)}>Editar</button>}{admin&&spec.complete&&<button disabled={saving} onClick={()=>void action(detail,'concluir')}>Concluir</button>}{admin&&<button disabled={saving} onClick={()=>void action(detail,'arquivar')}>Arquivar</button>}{cat==='termo'&&detail.pode_aceitar&&<button className="primary" disabled={saving} onClick={()=>void action(detail,'aceitar')}>Aceitar declaração</button>}</>}</div>{audit.length>0&&<ul>{audit.map((a,i)=><li key={i}>{a}</li>)}</ul>}</section>}
    </section>
  </div>;
}
