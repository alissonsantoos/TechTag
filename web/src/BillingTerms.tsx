import type {PaymentStatus} from './CheckoutPending';
export function BillingTerms({status,accepted,onChange,paid}:{status:PaymentStatus|null;accepted:boolean;onChange:(v:boolean)=>void;paid:boolean}){
 if(!status?.recorrente||!status.termos)return null;
 return <div className="panel" style={{margin:'16px 0',padding:16}}>
  <details><summary style={{cursor:'pointer',fontWeight:600}}>Ler condições comerciais e aviso de privacidade</summary><p style={{whiteSpace:'pre-wrap',lineHeight:1.55}}>{status.termos.texto}</p><small>Versão {status.termos.versao}</small></details>
  <label style={{display:'flex',alignItems:'flex-start',gap:10,marginTop:15}}><input style={{width:18,height:18,flexShrink:0}} type="checkbox" checked={accepted} onChange={e=>onChange(e.target.checked)}/><span>Li e aceito as condições comerciais e estou ciente do tratamento de dados{paid?', autorizando a geração de cobranças mensais por Pix no valor indicado. Pagarei cada cobrança pelo Asaas.':'. Nenhuma cobrança será gerada.'}</span></label>
 </div>
}
