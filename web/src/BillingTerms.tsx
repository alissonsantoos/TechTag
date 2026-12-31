import type {PaymentStatus} from './CheckoutPending';
import {useEffect,useState} from 'react';
import {api} from './api';
import {money} from './PlanCard';
import {planNames} from './CheckoutPending';

function downloadText(text:string,name:string){
 const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
 window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function BillingTerms({status,accepted,onChange,paid}:{status:PaymentStatus|null;accepted:boolean;onChange:(v:boolean)=>void;paid:boolean}){
 if(!status?.recorrente)return null;
 if(!status.termos)return <p className="error" role="alert">Termos indisponíveis. Atualize a disponibilidade antes de continuar.</p>;
 const terms=status.termos;
 return <section className="billing-terms" aria-label="Termos de contratação">
  <div className="billing-terms-header"><div><h4>Termos de contratação e privacidade</h4><small>Versão {terms.versao}</small></div><button type="button" onClick={()=>downloadText(terms.texto,'TechTag-Termos-'+terms.versao+'.txt')}>Baixar termos</button></div>
  {status.ambiente==='sandbox'&&<p className="billing-terms-test">Ambiente Sandbox · aceite de teste, sem cobrança real.</p>}
  <details><summary>Ler os termos completos</summary><div className="billing-terms-document" tabIndex={0} aria-label="Texto dos termos">{terms.texto.split('\n\n').map((p,i)=><p key={i}>{p}</p>)}</div></details>
  <label className="billing-terms-accept"><input type="checkbox" checked={accepted} onChange={e=>onChange(e.target.checked)}/><span>Li e aceito os Termos de Contratação e estou ciente do Aviso de Privacidade{paid?', autorizando a geração de cobranças mensais por Pix no valor indicado. Pagarei cada cobrança pelo Asaas.':'. Nenhuma cobrança será gerada.'}</span></label>
 </section>
}

type Acceptance={id:string;instituicao_id:string;usuario_id:string;ambiente:string;plano_codigo:string;valor_centavos:number;versao:string;documento_hash:string;aceito_em:string};
type AcceptancePage={itens:Acceptance[];mais:boolean};
export function AcceptanceHistory({token,revision}:{token:string;revision:number}){
 const [rows,setRows]=useState<Acceptance[]>([]),[more,setMore]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(''),[downloadId,setDownloadId]=useState<string|null>(null),[offset,setOffset]=useState(0);
 useEffect(()=>{let live=true;setRows([]);setMore(false);setLoading(true);setError('');
  api<AcceptancePage>('/api/saas/aceites?offset='+offset,token).then(r=>{if(live){setRows(r.itens||[]);setMore(!!r.mais)}}).catch(e=>{if(live)setError(e.message)}).finally(()=>{if(live)setLoading(false)});
  return()=>{live=false};
 },[token,revision,offset]);
 async function download(a:Acceptance){
  setDownloadId(a.id);setError('');
  try{
   const r=await api<Acceptance&{documento:string}>('/api/saas/aceites/'+a.id,token);
   const header=['TechTag — comprovante de aceite eletrônico','Identificador: '+r.id,'Instituição: '+r.instituicao_id,'Usuário: '+r.usuario_id,'Plano: '+(planNames[r.plano_codigo]||r.plano_codigo),'Valor mensal: '+money(r.valor_centavos),'Ambiente: '+(r.ambiente==='production'?'Real':'Sandbox — teste'),'Data/hora (UTC): '+r.aceito_em,'Versão: '+r.versao,'SHA-256 do texto aceito: '+r.documento_hash,'','--- TEXTO ACEITO (registro original) ---',''].join('\n');
   downloadText(header+'\n'+r.documento,'TechTag-Aceite-'+r.id+'.txt');
  }catch(e){setError(e instanceof Error?e.message:'Não foi possível baixar o aceite.')}finally{setDownloadId(null)}
 }
 return <section className="panel billing-history" aria-label="Histórico de aceites contratuais">
  <div className="billing-heading"><h3>Termos e aceites contratuais</h3><p>Consulte e baixe o documento exato registrado em cada contratação. O aceite não comprova pagamento.</p></div>
  {error&&<p className="error" role="alert">{error}</p>}
  {loading?<p role="status">Consultando aceites…</p>:rows.length?<div className="tablewrap"><table><thead><tr><th>Plano e valor</th><th>Data do aceite</th><th>Versão</th><th>Ambiente</th><th>Documento</th></tr></thead><tbody>{rows.map(a=><tr key={a.id}><td>{planNames[a.plano_codigo]||a.plano_codigo} · {money(a.valor_centavos)}</td><td>{new Date(a.aceito_em).toLocaleString('pt-BR')}</td><td>{a.versao}</td><td>{a.ambiente==='production'?'Real':'Sandbox'}</td><td><button type="button" disabled={downloadId!==null} onClick={()=>void download(a)}>{downloadId===a.id?'Baixando…':'Baixar aceite'}</button></td></tr>)}</tbody></table></div>:!error&&<p>Nenhum aceite registrado para esta instituição.</p>}
  {(offset>0||more)&&<div className="checkout-actions"><button type="button" disabled={loading||offset===0} onClick={()=>setOffset(v=>Math.max(0,v-25))}>Anterior</button><button type="button" disabled={loading||!more} onClick={()=>setOffset(v=>v+25)}>Próxima</button></div>}
 </section>
}
