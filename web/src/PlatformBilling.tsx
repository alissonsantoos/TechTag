import {useEffect,useState} from 'react';
import {api} from './api';
import {money} from './PlanCard';
type Row={id:string;instituicao:string;ambiente:string;plano_codigo:string;valor_centavos:number;status:string;subscription_id:string|null;periodo_pago_ate:string|null;recebido_centavos:number;aceito_em:string;versao:string};
type Acceptance={id:string;instituicao:string;ambiente:string;plano_codigo:string;valor_centavos:number;versao:string;aceito_em:string;documento_hash:string;documento?:string};
export function PlatformBilling({token}:{token:string}){
 const [rows,setRows]=useState<Row[]>([]),[acceptances,setAcceptances]=useState<Acceptance[]>([]),[detail,setDetail]=useState<Acceptance|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function load(){setBusy(true);setError('');try{const [a,b]=await Promise.all([api<Row[]>('/api/platform/recorrencias',token),api<Acceptance[]>('/api/platform/aceites',token)]);setRows(a);setAcceptances(b)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 useEffect(()=>{void load()},[token]);
 const label=(v:string)=>v==='production'?'Real':'Teste';
 return <section className="panel"><div className="billing-heading"><h3>Recorrências e aceites comerciais</h3><p>Pagamentos reais e simulações são registrados separadamente. Valores confirmados não incluem estornos.</p></div><button disabled={busy} onClick={()=>void load()}>Atualizar</button>{error&&<p className="error" role="alert">{error}</p>}
 <div className="tablewrap"><table><thead><tr>{['Instituição','Ambiente','Plano','Situação','Mensalidade','Recebido','Referência Asaas'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.instituicao}</td><td>{label(r.ambiente)}</td><td>{r.plano_codigo}</td><td>{r.status}</td><td>{money(r.valor_centavos)}</td><td>{money(r.recebido_centavos)}</td><td>{r.subscription_id||'Em conciliação'}</td></tr>)}</tbody></table></div>{!rows.length&&<p>Nenhuma recorrência registrada.</p>}
 <h3>Histórico dos aceites</h3><div className="tablewrap"><table><thead><tr>{['Instituição','Ambiente','Plano','Versão','Aceito em','Documento'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{acceptances.map(a=><tr key={a.id}><td>{a.instituicao}</td><td>{label(a.ambiente)}</td><td>{a.plano_codigo}</td><td>{a.versao}</td><td>{new Date(a.aceito_em).toLocaleString('pt-BR')}</td><td><button onClick={async()=>{try{setDetail(await api<Acceptance>('/api/platform/aceites/'+a.id,token))}catch(e){setError((e as Error).message)}}}>Consultar</button></td></tr>)}</tbody></table></div>{!acceptances.length&&<p>Nenhum aceite registrado.</p>}
 {detail&&<div className="panel" style={{marginTop:16}}><h3>Documento aceito — {detail.instituicao}</h3><p style={{whiteSpace:'pre-wrap'}}>{detail.documento}</p><small style={{overflowWrap:'anywhere'}}>SHA-256: {detail.documento_hash}</small><div><button onClick={()=>setDetail(null)}>Fechar</button></div></div>}
 </section>
}
