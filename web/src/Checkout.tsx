import {BillingTerms} from './BillingTerms';
import {documentMask} from './masks';
import {useEffect,useState,useRef} from 'react';
import {api,type Sessao} from './api';
import {Plan,PlanFeatures,money} from './PlanCard';
import {CheckoutPending,PaymentAvailability,useAutoPaymentCheck,type PaymentStatus,type PendingInvoice,type CheckoutResult} from './CheckoutPending';
export function Checkout({session,done,logout}:{session:Sessao;done:()=>void;logout:()=>void}){
 const [plans,setPlans]=useState<Plan[]>([]),[selected,select]=useState(''),[cpf,setCpf]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[invoice,setInvoice]=useState<PendingInvoice|null>(null);
 const seq=useRef(0),inFlight=useRef(false);
 const [lastChecked,setLastChecked]=useState<number>();
 const [status,setStatus]=useState<PaymentStatus|null>(null),[refreshing,setRefreshing]=useState(true),[revision,setRevision]=useState(0);
 const [accepted,setAccepted]=useState(false);
 const available=status?.configurado===true;
 const termsRequired=!!status?.recorrente;
 useEffect(()=>setAccepted(false),[selected,plans.find(p=>p.codigo===selected)?.preco_centavos,status?.termos?.hash]);
 const admin=session.usuario.papel==='admin';
 useEffect(()=>{
  const current=++seq.current;
  if(!busy){setRefreshing(true);Promise.all([api<Plan[]>('/api/saas/planos'),admin?api<PendingInvoice|null>('/api/saas/checkout',session.token):Promise.resolve(null),admin?api<PaymentStatus>('/api/saas/checkout/status',session.token).catch(()=>null):Promise.resolve(null)]).then(([p,i,s])=>{if(seq.current===current){setPlans(p);setInvoice(i);setStatus(s);setLoaded(true)}}).catch(e=>{if(seq.current===current){setLoaded(false);setError(e.message)}}).finally(()=>{if(seq.current===current)setRefreshing(false)});}
  return()=>{seq.current++};
 },[session.token,admin,busy,revision]);
 async function action(kind:'create'|'verify'|'cancel'='create'){
  if(inFlight.current||busy||refreshing||!loaded||!admin||(kind==='create'?(!!invoice||!selected||!status||(termsRequired&&(!status.termos||!accepted))||(selected!=='free'&&!available)):!available))return;
  inFlight.current=true;if(kind!=='create')setLastChecked(Date.now());
  seq.current++;
  setBusy(true);setError('');setNotice('');
  try{
   const path=kind==='verify'?'/api/saas/checkout/confirmar':kind==='cancel'?'/api/saas/checkout/cancelar':'/api/saas/checkout';
   const r=await api<CheckoutResult>(path,session.token,kind==='create'?{plano:selected,cpfCnpj:cpf.replace(/\D/g,'')||undefined,...(termsRequired?{aceite:accepted,termos_hash:status?.termos?.hash,valor_centavos:plans.find(p=>p.codigo===selected)?.preco_centavos}: {})}:{});
   if(r.ativa)done();
   else if(r.liberada){setInvoice(null);select('');setNotice(r.mensagem||'Escolha um novo plano.')}
   else{setNotice(r.mensagem||'Aguardando confirmação do pagamento.');setInvoice({url:r.url??invoice?.url??null,plano_codigo:r.plano_codigo||invoice?.plano_codigo||selected,recorrente:r.recorrente??invoice?.recorrente,ambiente:r.ambiente??invoice?.ambiente,status:r.status??invoice?.status,periodo_pago_ate:r.periodo_pago_ate??invoice?.periodo_pago_ate})}
  }catch(e){setError(e instanceof Error?e.message:'Falha na contratação.')}finally{inFlight.current=false;setBusy(false)}
 }
 useAutoPaymentCheck(!!invoice&&invoice.status!=='ativa'&&invoice.status!=='revisao'&&available&&loaded&&admin,()=>void action('verify'));
 return <main className="checkout-page"><header><strong>TechTag</strong><button onClick={logout}>Sair</button></header><h1>Escolha seu plano</h1><p>Selecione a assinatura da sua instituição. {status?.ambiente==='production'?'Planos pagos geram cobranças mensais reais por Pix.':'Planos pagos utilizam o ambiente de testes.'}</p>{error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="success" role="status">{notice}</p>}{admin&&<PaymentAvailability status={status} refreshing={refreshing||busy} refresh={()=>{setError('');setRevision(v=>v+1)}}/>}{!admin?<p>Solicite a contratação ao administrador da instituição.</p>:invoice?<CheckoutPending invoice={invoice} lastChecked={lastChecked} available={available&&loaded} busy={busy||refreshing} verify={()=>void action('verify')} cancel={()=>void action('cancel')}/>:<><div className="checkout-grid">{plans.map(p=><button key={p.codigo} disabled={!loaded||busy||refreshing||(!available&&p.codigo!=='free')} className={'checkout-plan '+(selected===p.codigo?'chosen':'')} aria-pressed={selected===p.codigo} onClick={()=>select(p.codigo)}><h2>{p.nome}</h2><strong>{money(p.preco_centavos)} / mês</strong><PlanFeatures p={p}/><span className="plan-tag">{selected===p.codigo?'Selecionado':!available&&p.codigo!=='free'?'Pagamento indisponível':'Selecionar plano'}</span></button>)}</div>{selected&&selected!=='free'&&<label>{status?.ambiente==='production'?'CPF/CNPJ do pagador':'CPF/CNPJ de teste'}<input value={cpf} onChange={e=>setCpf(documentMask(e.target.value))} inputMode="numeric" maxLength={18} placeholder="CPF ou CNPJ"/></label>}{selected&&<BillingTerms status={status} accepted={accepted} onChange={setAccepted} paid={selected!=='free'}/>}<button className="primary" disabled={!loaded||!selected||busy||refreshing||(!status||(termsRequired&&(!status.termos||!accepted)))||(selected!=='free'&&(!available||![11,14].includes(cpf.replace(/\D/g,'').length)))} onClick={()=>void action()}>{busy?'Aguarde…':selected==='free'?'Começar gratuitamente':'Continuar para pagamento'}</button></>}</main>;
}
