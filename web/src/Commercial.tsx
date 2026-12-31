import {PlatformBilling} from './PlatformBilling';
import {AcceptanceHistory,BillingTerms} from './BillingTerms';
import {documentMask} from './masks';
import {useEffect,useState,useRef} from 'react';
import {CheckoutPending,PaymentAvailability,useAutoPaymentCheck,type PaymentStatus,type PendingInvoice,type CheckoutResult} from './CheckoutPending';
import {api} from './api';
import {Subscription} from './Subscription';
import {Plan,PlanFeatures,money} from './PlanCard';
type Inst={id:string;nome:string;tipo:string;plano_codigo:string;status:string;expira_em:string|null;preco_centavos:number;usuarios:number;equipamentos:number;solicitado?:string};
type Payment={pagamento_id:string;plano_codigo:string;valor_centavos:number;confirmado_em:string;ambiente?:string;status?:string};
export function Commercial({token,refresh,admin,onUpdated}:{token:string;refresh:number;admin:boolean;onUpdated:()=>void}){
 const [payments,setPayments]=useState<Payment[]>([]);
 const [plans,setPlans]=useState<Plan[]>([]),[current,setCurrent]=useState(''),[invoice,setInvoice]=useState<PendingInvoice|null>(null),[selected,setSelected]=useState<Plan|null>(null),[cpf,setCpf]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0),[notice,setNotice]=useState(''),[loaded,setLoaded]=useState(false),[paymentStatus,setPaymentStatus]=useState<PaymentStatus|null>(null),[refreshing,setRefreshing]=useState(true),[currentActive,setCurrentActive]=useState(false),[currentStatus,setCurrentStatus]=useState(''),[lastChecked,setLastChecked]=useState<number>();
 const loadSeq=useRef(0),confirmRef=useRef<HTMLElement>(null),inFlight=useRef(false),previousPlan=useRef<string|null>(null);
 async function load(){
  const seq=++loadSeq.current;setRefreshing(true);
  try{
   const [p,a]=await Promise.all([api<Plan[]>('/api/saas/planos'),api<{ativa:boolean;assinatura:{codigo:string;status:string;expira_em:string|null}|null}>('/api/saas/assinatura',token)]);
   if(seq!==loadSeq.current)return;
   const signature=JSON.stringify([a.assinatura?.codigo,a.assinatura?.status,a.assinatura?.expira_em,a.ativa]);const changed=previousPlan.current!==null&&previousPlan.current!==signature;;
   setPlans(p);setCurrent(a.assinatura?.codigo||'');setCurrentActive(a.ativa);setCurrentStatus(a.assinatura?.status||'');
   if(admin){
    const [paymentRows,checkout,status]=await Promise.all([api<Payment[]>('/api/saas/pagamentos',token),api<PendingInvoice|null>('/api/saas/checkout',token),api<PaymentStatus>('/api/saas/checkout/status',token).catch(()=>null)]);
    if(seq!==loadSeq.current)return;
    setPayments(paymentRows);setInvoice(checkout);setPaymentStatus(status);if(checkout)setSelected(null);
   }
   setLoaded(true);previousPlan.current=signature;
   if(changed){if(a.ativa)setNotice('Assinatura atualizada e acesso confirmado.');onUpdated()}
  }catch(e){if(seq===loadSeq.current){setLoaded(false);setError((e as Error).message)}}finally{if(seq===loadSeq.current)setRefreshing(false)}
 }
 useEffect(()=>{if(!busy)void load();return()=>{loadSeq.current++}},[token,refresh,revision,busy]);
 const [accepted,setAccepted]=useState(false);
 const termsRequired=!!paymentStatus?.recorrente;
 useEffect(()=>setAccepted(false),[selected?.codigo,selected?.preco_centavos,paymentStatus?.termos?.hash]);
 const available=paymentStatus?.configurado===true;
 const retry=()=>{setError('');setNotice('');setRevision(v=>v+1)};
 async function change(action:'create'|'verify'|'cancel'='create'){
  if(inFlight.current||busy||!admin||!loaded||refreshing)return;
  if(action==='create'?(!selected||!!invoice||!paymentStatus||(termsRequired&&(!paymentStatus.termos||!accepted))||currentStatus==='suspensa'||currentStatus==='cancelada'||(selected.codigo!=='free'&&!available)):!available)return;
  inFlight.current=true;
  if(action!=='create')setLastChecked(Date.now());
  loadSeq.current++;
  setBusy(true);setError('');setNotice('');
  try{
   const path=action==='verify'?'/api/saas/checkout/confirmar':action==='cancel'?'/api/saas/checkout/cancelar':'/api/saas/checkout';
   const r=await api<CheckoutResult>(path,token,action==='create'?{plano:selected?.codigo,cpfCnpj:cpf.replace(/\D/g,'')||undefined,...(termsRequired?{aceite:accepted,termos_hash:paymentStatus?.termos?.hash,valor_centavos:selected?.preco_centavos}:{})}:{});
   if(r.ativa){previousPlan.current=null;setSelected(null);setInvoice(null);setNotice('Assinatura atualizada.');onUpdated()}
   else if(r.liberada){setInvoice(null);setSelected(null);setNotice(r.mensagem||'Você já pode escolher outro plano.')}
   else{setNotice(r.mensagem||'Cobrança aguardando confirmação.');setInvoice({url:r.url??invoice?.url??null,plano_codigo:r.plano_codigo||invoice?.plano_codigo||selected?.codigo||'',recorrente:r.recorrente??invoice?.recorrente,ambiente:r.ambiente??invoice?.ambiente,status:r.status??invoice?.status,periodo_pago_ate:r.periodo_pago_ate??invoice?.periodo_pago_ate});setSelected(null)}
  }catch(e){setError((e as Error).message)}finally{inFlight.current=false;setBusy(false)}
 }
 useAutoPaymentCheck(!!invoice&&invoice.status!=='ativa'&&invoice.status!=='revisao'&&available&&loaded&&admin,()=>void change('verify'));
 useEffect(()=>{if(selected&&!invoice)confirmRef.current?.scrollIntoView({block:'nearest',behavior:'auto'})},[selected,invoice]);
 return <div className="commercial billing-page">
  <Subscription token={token} refresh={refresh+revision}/>
  {admin&&<PaymentAvailability status={paymentStatus} refreshing={refreshing||busy} refresh={retry}/>}
  {error&&<p className="error billing-message" role="alert">{error}</p>}{notice&&<p className="success billing-message" role="status">{notice}</p>}
  {invoice&&admin&&<CheckoutPending invoice={invoice} lastChecked={lastChecked} available={available&&loaded} busy={busy||refreshing} verify={()=>void change('verify')} cancel={()=>void change('cancel')}/>}
  <section className="billing-plans" aria-label="Comparar planos">
   <div className="billing-heading"><h3>Planos e preços</h3><p>{currentStatus==='suspensa'||currentStatus==='cancelada'?'A assinatura está bloqueada pela administração da plataforma.':invoice?(invoice.recorrente?'Cancele a renovação atual para escolher outro plano.':'Resolva a contratação pendente para trocar de plano.'):admin?'Escolha o plano adequado à sua instituição.':'A contratação é gerenciada pelo administrador da sua instituição.'}</p></div>
   <div className="plan-grid">{plans.map(p=>{
    const isCurrent=current===p.codigo,blocked=!!invoice||(!available&&p.codigo!=='free')||currentStatus==='suspensa'||currentStatus==='cancelada';
    return <article className={'plan-card '+(isCurrent?'current-plan':'')} key={p.codigo}>
     <div className="plan-top"><h3>{p.nome}</h3>{isCurrent&&<span className="plan-tag">Plano atual</span>}</div>
     <strong className="billing-price">{money(p.preco_centavos)} <small>/ mês</small></strong><PlanFeatures p={p}/>
     <button className={isCurrent?'billing-current':'primary'} disabled={!admin||!loaded||busy||refreshing||blocked||!current||(isCurrent&&currentActive)} onClick={()=>{setSelected(p);setCpf('')}}>{isCurrent&&currentActive?'Seu plano':invoice?(invoice.recorrente?'Recorrência existente':'Aguardando verificação'):currentStatus==='suspensa'||currentStatus==='cancelada'?'Acesso bloqueado':!available&&p.codigo!=='free'?'Pagamento indisponível':isCurrent?'Renovar plano':p.codigo==='free'?'Alterar para gratuito':'Contratar plano'}</button>
    </article>
   })}</div>
  </section>
  {selected&&!invoice&&<section className="panel billing-confirm" ref={confirmRef}><div className="billing-heading"><h3>Confirmar {selected.nome}</h3><p>{selected.codigo==='free'?'A mudança é imediata se os limites forem compatíveis.':termsRequired?'O plano atual permanece até a confirmação do primeiro Pix; novas cobranças serão geradas mensalmente.':'Seu plano atual permanece até a confirmação do pagamento de teste.'}</p></div><div className="billing-total"><span>{selected.codigo==='free'?'Novo valor mensal':termsRequired?'Valor mensal · Pix':'Cobrança de teste · 30 dias'}</span><strong>{money(selected.preco_centavos)}</strong></div>{selected.codigo!=='free'&&<label>{paymentStatus?.ambiente==='production'?'CPF/CNPJ do pagador':'CPF/CNPJ de teste'}<input value={cpf} onChange={e=>setCpf(documentMask(e.target.value))} inputMode="numeric" maxLength={18} placeholder="CPF ou CNPJ"/></label>}<BillingTerms status={paymentStatus} accepted={accepted} onChange={setAccepted} paid={selected.codigo!=='free'}/><div className="checkout-actions"><button className="primary" disabled={busy||refreshing||!loaded||(!paymentStatus||(termsRequired&&(!paymentStatus.termos||!accepted)))||(selected.codigo!=='free'&&(!available||![11,14].includes(cpf.replace(/\D/g,'').length)))} onClick={()=>void change()}>{selected.codigo==='free'?'Confirmar alteração':'Continuar para pagamento'}</button><button disabled={busy} onClick={()=>setSelected(null)}>Cancelar</button></div></section>}
  {admin&&<section className="panel billing-history"><div className="billing-heading"><h3>Histórico de pagamentos confirmados</h3></div>{payments.length?<div className="tablewrap"><table><thead><tr><th>Plano</th><th>Valor</th><th>Confirmação</th><th>Ambiente / situação</th></tr></thead><tbody>{payments.map(p=><tr key={p.pagamento_id}><td>{plans.find(x=>x.codigo===p.plano_codigo)?.nome||p.plano_codigo}</td><td>{money(p.valor_centavos)}</td><td>{new Date(p.confirmado_em).toLocaleString('pt-BR')}</td><td>{p.ambiente==='production'?'Real':'Teste'} · {p.status&&!['CONFIRMED','RECEIVED'].includes(p.status)?'Em revisão / estorno':'Confirmado'}</td></tr>)}</tbody></table></div>:<p>Nenhum pagamento registrado.</p>}</section>}
  {admin&&<AcceptanceHistory token={token} revision={refresh+revision+(busy?1:0)}/>}
  <p className="billing-footer">{paymentStatus?.ambiente==='production'?'Cobrança real · recorrência mensal por Pix.':termsRequired?'Ambiente de testes · recorrência mensal simulada.':'Ambiente de testes · sem cobrança recorrente nesta versão.'}</p>
 </div>
}
export function Platform({token}:{token:string}){const [rows,setRows]=useState<Inst[]>([]),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[edit,setEdit]=useState<Inst|null>(null),[search,setSearch]=useState('');async function load(){setBusy(true);setError('');try{setRows(await api<Inst[]>('/api/platform/instituicoes',token))}catch(e){setError((e as Error).message)}finally{setBusy(false)}}useEffect(()=>{void load()},[token]);const active=rows.filter(r=>r.status==='ativa'&&(!r.expira_em||Date.parse(r.expira_em)>Date.now()));return <div className="commercial"><div className="plan-grid"><article className="plan-card">Instituições<strong>{rows.length}</strong></article><article className="plan-card">Ativas<strong>{active.length}</strong></article><article className="plan-card">Em avaliação<strong>{rows.filter(r=>r.status==='avaliacao'&&!!r.expira_em&&Date.parse(r.expira_em)>Date.now()).length}</strong></article><article className="plan-card">Valor mensal nominal<strong>{money(active.reduce((s,r)=>s+r.preco_centavos,0))}</strong><small>Não representa pagamentos recebidos</small></article></div>{error&&<p role="alert" className="error">{error}</p>}{notice&&<p role="status">{notice}</p>}<section className="panel"><h3>Instituições e assinaturas</h3><p>Alterações manuais não geram cobranças. Se houver renovação aberta, concilie ou encerre a recorrência primeiro.</p><input placeholder="Pesquisar instituição" value={search} onChange={e=>setSearch(e.target.value)}/><button disabled={busy} onClick={()=>void load()}>Atualizar</button><div className="tablewrap"><table><thead><tr>{['Instituição','Plano','Situação','Equipamentos','Usuários','Ação'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{rows.filter(r=>r.nome.toLowerCase().includes(search.toLowerCase())).map(r=><tr key={r.id}><td>{r.nome}</td><td>{r.plano_codigo}</td><td>{r.status}{r.expira_em&&Date.parse(r.expira_em)<=Date.now()?' (vencida)':''}</td><td>{r.equipamentos}</td><td>{r.usuarios}</td><td><button onClick={()=>setEdit({...r,plano_codigo:r.plano_codigo})}>Editar</button></td></tr>)}</tbody></table></div></section>{edit&&<form className="panel platform-form" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');try{await api('/api/platform/instituicoes/'+edit.id+'/assinatura',token,{plano_codigo:edit.plano_codigo,status:edit.status,expira_em:edit.expira_em},'PATCH');setEdit(null);setNotice('Assinatura atualizada.');await load()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}><h3>Editar assinatura — {edit.nome}</h3><label>Plano<select value={edit.plano_codigo} onChange={e=>setEdit({...edit,plano_codigo:e.target.value})}>{(edit.plano_codigo==='pendente'?['pendente','free','individual','professional','enterprise','legado']:['free','individual','professional','enterprise','legado']).map(p=><option key={p} disabled={p==='pendente'}>{p}</option>)}</select></label><label>Situação<select value={edit.status} onChange={e=>setEdit({...edit,status:e.target.value})}>{['ativa','avaliacao','suspensa','cancelada'].map(p=><option key={p}>{p}</option>)}</select></label><label>Vencimento (UTC)<input type="date" value={edit.expira_em?.slice(0,10)||''} onChange={e=>setEdit({...edit,expira_em:e.target.value?new Date(e.target.value+'T23:59:59Z').toISOString():null})}/></label><button className="primary" disabled={busy||edit.plano_codigo==='pendente'}>Salvar assinatura</button><button type="button" onClick={()=>setEdit(null)}>Cancelar</button></form>}<PlatformBilling token={token}/></div>}
