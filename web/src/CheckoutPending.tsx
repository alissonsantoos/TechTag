import {confirmar} from './Confirm';
import {useEffect,useRef} from 'react';
export type PendingInvoice={url:string|null;plano_codigo:string};
export type CheckoutResult={ativa:boolean;liberada?:boolean;url?:string|null;plano_codigo?:string;mensagem?:string};
export type PaymentStatus={ambiente:'sandbox';configurado:boolean;motivo:'credencial_ausente'|'desativado'|null};
export const planNames:Record<string,string>={free:'Free',individual:'Individual',professional:'Professional',enterprise:'Enterprise'};
export function PaymentAvailability({status,refreshing,refresh}:{status:PaymentStatus|null;refreshing:boolean;refresh:()=>void}){
 return <div className={'payment-availability '+(status?.configurado?'payment-configured':'payment-limited')} role="status">
  <div><span className="payment-dot" aria-hidden="true"/><strong>{status?.configurado?'Pagamento de teste configurado':status?'Pagamentos temporariamente indisponíveis':refreshing?'Consultando disponibilidade de pagamento':'Não foi possível verificar os pagamentos'}</strong>
   <p>{status?.configurado?'Asaas Sandbox · não movimenta dinheiro real.':status?'A integração de pagamentos precisa ser configurada pela administração da plataforma.':'Aguarde a consulta ou tente novamente.'}</p></div>
  <button type="button" disabled={refreshing} onClick={refresh}>{refreshing?'Atualizando…':'Atualizar disponibilidade'}</button>
 </div>;
}
// While the page is visible, check existing payments only. Never create or cancel a charge automatically.
export function useAutoPaymentCheck(enabled:boolean,verify:()=>void){
 const latest=useRef(verify);latest.current=verify;
 useEffect(()=>{if(!enabled)return;let last=Date.now();const check=()=>{if(document.hidden||Date.now()-last<24000)return;last=Date.now();latest.current()};const t=window.setInterval(check,25000);window.addEventListener('focus',check);document.addEventListener('visibilitychange',check);return()=>{window.clearInterval(t);window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',check)}},[enabled]);
}
export function CheckoutPending({invoice,busy,available,verify,cancel,lastChecked}:{invoice:PendingInvoice;busy:boolean;available:boolean;verify:()=>void;cancel:()=>void;lastChecked?:number}){
 return <section className="checkout-pending" aria-label="Contratação pendente">
  <div className="checkout-pending-head"><div><span className="checkout-state">Aguardando verificação</span><h3>Contratação pendente — {planNames[invoice.plano_codigo]||invoice.plano_codigo}</h3></div></div>
  <p>{available?(invoice.url?'Existe uma cobrança de teste vinculada a esta contratação.':'Vamos consultar a tentativa no Asaas para recuperar a cobrança ou liberar a contratação.'):'Não é possível consultar esta tentativa enquanto a integração de pagamento estiver indisponível.'}</p>
  {invoice.url&&available&&<a className="checkout-invoice-link" href={invoice.url} target="_blank" rel="noopener noreferrer">Abrir cobrança de teste ↗</a>}
  <div className="checkout-actions">
   <button className="primary" disabled={busy||!available} onClick={verify}>{busy?'Aguarde…':'Verificar pagamento'}</button>
   <button disabled={busy||!available} onClick={async()=>{if(await confirmar('Cancelar esta contratação de teste? Uma cobrança já paga será verificada, não cancelada.'))cancel()}}>Cancelar contratação pendente</button>
  </div>
  {available&&<p className="payment-check-note" role="status">{lastChecked?'Verificação solicitada às '+new Date(lastChecked).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'})+' · ':'Verificação automática a cada 25 segundos · '}o plano só é liberado após confirmação do Asaas.</p>}
  <small>Seu acesso atual não muda por causa desta tentativa. Não é possível iniciar outra cobrança até confirmar ou cancelar a anterior com segurança.</small>
 </section>;
}
