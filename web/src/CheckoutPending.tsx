import {confirmar} from './Confirm';

export type PendingInvoice={url:string|null;plano_codigo:string};
export type CheckoutResult={ativa:boolean;liberada?:boolean;url?:string|null;plano_codigo?:string;mensagem?:string};

export function CheckoutPending({invoice,busy,verify,cancel}:{invoice:PendingInvoice;busy:boolean;verify:()=>void;cancel:()=>void}){
 return <section className="panel" aria-label="Contratação pendente">
  <h3>Contratação pendente{invoice.plano_codigo?' — '+invoice.plano_codigo:''}</h3>
  {invoice.url?<><p>Existe uma cobrança de teste vinculada a esta contratação.</p><a href={invoice.url} target="_blank" rel="noopener noreferrer">Abrir cobrança Sandbox</a></>:<p>A cobrança ainda não possui link. Verifique no Asaas para recuperar o pagamento ou liberar uma tentativa que não foi concluída.</p>}
  <div className="toolbar">
   <button className="primary" disabled={busy} onClick={verify}>{busy?'Verificando…':'Verificar pagamento'}</button>
   <button disabled={busy} onClick={async()=>{if(await confirmar('Cancelar esta contratação de teste? Uma cobrança já paga será verificada, não cancelada.'))cancel()}}>Cancelar contratação pendente</button>
  </div>
  <small>O plano atual permanece ativo até a confirmação de um novo pagamento. O cancelamento só libera cobranças não pagas ou tentativas não concluídas.</small>
 </section>;
}
