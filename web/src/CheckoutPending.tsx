import {confirmar} from './Confirm';
import {useEffect,useRef} from 'react';
export type PendingInvoice={url:string|null;plano_codigo:string;recorrente?:boolean;ambiente?:'sandbox'|'production';status?:string;periodo_pago_ate?:string|null};
export type CheckoutResult={ativa:boolean;liberada?:boolean;url?:string|null;plano_codigo?:string;mensagem?:string;recorrente?:boolean;ambiente?:'sandbox'|'production';status?:string;periodo_pago_ate?:string|null};
export type PaymentStatus={ambiente:'sandbox'|'production';configurado:boolean;motivo:'credencial_ausente'|'desativado'|null;recorrente?:boolean;termos?:{versao:string;hash:string;texto:string};forma?:string};
export const planNames:Record<string,string>={free:'Free',individual:'Individual',professional:'Professional',enterprise:'Enterprise'};
export function PaymentAvailability({status,refreshing,refresh}:{status:PaymentStatus|null;refreshing:boolean;refresh:()=>void}){
 return <div className={'payment-availability '+(status?.configurado?'payment-configured':'payment-limited')} role="status">
  <div><span className="payment-dot" aria-hidden="true"/><strong>{status?.configurado?(status.ambiente==='production'?'Pagamentos disponíveis':status.recorrente?'Recorrência de teste disponível':'Pagamento de teste configurado'):status?'Pagamentos temporariamente indisponíveis':refreshing?'Consultando disponibilidade de pagamento':'Não foi possível verificar os pagamentos'}</strong>
   <p>{status?.configurado?(status.ambiente==='production'?'Asaas · cobrança mensal por Pix. Pague cada vencimento.':status.recorrente?'Asaas Sandbox · simulação mensal, sem dinheiro real.':'Asaas Sandbox · não movimenta dinheiro real.'):status?'A integração de pagamentos precisa ser configurada pela administração da plataforma.':'Aguarde a consulta ou tente novamente.'}</p></div>
  <button type="button" disabled={refreshing} onClick={refresh}>{refreshing?'Atualizando…':'Atualizar disponibilidade'}</button>
 </div>;
}
// While the page is visible, check existing payments only. Never create or cancel a charge automatically.
export function useAutoPaymentCheck(enabled:boolean,verify:()=>void){
 const latest=useRef(verify);latest.current=verify;
 useEffect(()=>{if(!enabled)return;let last=Date.now();const check=()=>{if(document.hidden||Date.now()-last<24000)return;last=Date.now();latest.current()};const t=window.setInterval(check,25000);window.addEventListener('focus',check);document.addEventListener('visibilitychange',check);return()=>{window.clearInterval(t);window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',check)}},[enabled]);
}
export function CheckoutPending({invoice,busy,available,verify,cancel,lastChecked}:{invoice:PendingInvoice;busy:boolean;available:boolean;verify:()=>void;cancel:()=>void;lastChecked?:number}){
 const recurring=invoice.recorrente===true,active=invoice.status==='ativa',review=invoice.status==='revisao',test=invoice.ambiente!=='production';
 return <section className="checkout-pending" aria-label={recurring?'Recorrência mensal':'Contratação pendente'}>
  <div className="checkout-pending-head"><div><span className="checkout-state">{review?'Em revisão':active?'Recorrência ativa':'Aguardando verificação'}</span><h3>{recurring?'Assinatura mensal':'Contratação pendente'} — {planNames[invoice.plano_codigo]||invoice.plano_codigo}</h3></div></div>
  <p>{recurring?(review?'O suporte precisa revisar esta cobrança. Você pode solicitar o encerramento da recorrência.':active?'A cobrança é gerada mensalmente. Pague cada Pix para manter o acesso.':'A primeira cobrança será confirmada pelo Asaas.'):available?(invoice.url?'Existe uma cobrança de teste vinculada a esta contratação.':'Vamos consultar a tentativa no Asaas para recuperar a cobrança ou liberar a contratação.'):'Não é possível consultar esta tentativa enquanto a integração de pagamento estiver indisponível.'}</p>
  {recurring&&invoice.periodo_pago_ate&&<p>Período pago até {new Date(invoice.periodo_pago_ate).toLocaleDateString('pt-BR')}.</p>}
  {invoice.url&&available&&<a className="checkout-invoice-link" href={invoice.url} target="_blank" rel="noopener noreferrer">Abrir cobrança {test?'de teste':''} ↗</a>}
  <div className="checkout-actions">
   <button className="primary" disabled={busy||!available||review} onClick={verify}>{busy?'Aguarde…':'Verificar pagamento'}</button>
   <button disabled={busy||!available} onClick={async()=>{if(await confirmar(recurring?'Encerrar a geração de novas cobranças? O período pago será preservado.':'Cancelar esta contratação de teste? Uma cobrança já paga será verificada, não cancelada.'))cancel()}}>{recurring?'Cancelar renovação':'Cancelar contratação pendente'}</button>
  </div>
  {available&&!active&&!review&&<p className="payment-check-note" role="status">{lastChecked?'Verificação solicitada às '+new Date(lastChecked).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'})+' · ':'Verificação automática a cada 25 segundos · '}o plano só é liberado após confirmação do Asaas.</p>}
  <small>{recurring?'Para trocar de plano, encerre a recorrência atual. Não há débito automático no Pix comum.':'Seu acesso atual não muda por causa desta tentativa. Não é possível iniciar outra cobrança até confirmar ou cancelar a anterior com segurança.'}</small>
 </section>;
}
