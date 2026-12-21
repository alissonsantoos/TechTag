import {documentMask} from './masks';
import {useEffect,useState,useRef} from 'react';
import {api,type Sessao} from './api';
import {Plan,PlanFeatures,money} from './PlanCard';
import {CheckoutPending,type PendingInvoice,type CheckoutResult} from './CheckoutPending';
export function Checkout({session,done,logout}:{session:Sessao;done:()=>void;logout:()=>void}){
 const [plans,setPlans]=useState<Plan[]>([]),[selected,select]=useState(''),[cpf,setCpf]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[invoice,setInvoice]=useState<PendingInvoice|null>(null);
 const seq=useRef(0);
 const admin=session.usuario.papel==='admin';
 useEffect(()=>{
  const current=++seq.current;
  if(!busy)Promise.all([api<Plan[]>('/api/saas/planos'),admin?api<PendingInvoice|null>('/api/saas/checkout',session.token):Promise.resolve(null)]).then(([p,i])=>{if(seq.current===current){setPlans(p);setInvoice(i);setLoaded(true)}}).catch(e=>{if(seq.current===current)setError(e.message)});
  return()=>{seq.current++};
 },[session.token,admin,busy]);
 async function action(kind:'create'|'verify'|'cancel'='create'){
  if(busy)return;
  seq.current++;
  setBusy(true);setError('');setNotice('');
  try{
   const path=kind==='verify'?'/api/saas/checkout/confirmar':kind==='cancel'?'/api/saas/checkout/cancelar':'/api/saas/checkout';
   const r=await api<CheckoutResult>(path,session.token,kind==='create'?{plano:selected,cpfCnpj:cpf.replace(/\D/g,'')||undefined}:{});
   if(r.ativa)done();
   else if(r.liberada){setInvoice(null);select('');setNotice(r.mensagem||'Escolha um novo plano.')}
   else{setNotice(r.mensagem||'Aguardando confirmação do pagamento.');setInvoice({url:r.url??invoice?.url??null,plano_codigo:r.plano_codigo||invoice?.plano_codigo||selected})}
  }catch(e){setError(e instanceof Error?e.message:'Falha na contratação.')}finally{setBusy(false)}
 }
 return <main className="checkout-page"><header><strong>TechTag</strong><button onClick={logout}>Sair</button></header><h1>Escolha seu plano</h1><p>Selecione a assinatura da sua instituição. Planos pagos utilizam o ambiente de testes.</p>{error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="success" role="status">{notice}</p>}{!admin?<p>Solicite a contratação ao administrador da instituição.</p>:invoice?<CheckoutPending invoice={invoice} busy={busy} verify={()=>void action('verify')} cancel={()=>void action('cancel')}/>:<><div className="checkout-grid">{plans.map(p=><button key={p.codigo} disabled={!loaded||busy} className={'checkout-plan '+(selected===p.codigo?'chosen':'')} aria-pressed={selected===p.codigo} onClick={()=>select(p.codigo)}><h2>{p.nome}</h2><strong>{money(p.preco_centavos)} / mês</strong><PlanFeatures p={p}/><span className="plan-tag">{selected===p.codigo?'Selecionado':'Selecionar plano'}</span></button>)}</div>{selected&&selected!=='free'&&<label>CPF/CNPJ de teste<input value={cpf} onChange={e=>setCpf(documentMask(e.target.value))} inputMode="numeric" maxLength={18} placeholder="CPF ou CNPJ"/></label>}<button className="primary" disabled={!loaded||!selected||busy} onClick={()=>void action()}>{busy?'Aguarde…':selected==='free'?'Começar gratuitamente':'Continuar para pagamento'}</button></>}</main>;
}
