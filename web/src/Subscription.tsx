import {useEffect,useState} from 'react';
import {api} from './api';
type Info={ativa:boolean;assinatura:null|{nome:string;status:string;expira_em:string|null;limite_equipamentos:number|null;limite_usuarios:number|null};uso:{equipamentos:number;usuarios:number}};
function Usage({label,value,limit}:{label:string;value:number;limit:number|null}){return <div className="usage-item"><div><span>{label}</span><strong>{value} / {limit??'Sem limite comercial'}</strong></div>{limit!==null&&<progress aria-label={label} max={Math.max(1,limit)} value={Math.min(value,limit)}/>}</div>}
export function Subscription({token,refresh}:{token:string;refresh:number}){
 const [info,setInfo]=useState<Info|null>(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;setError('');api<Info>('/api/saas/assinatura',token).then(v=>{if(live)setInfo(v)}).catch(e=>{if(live){setInfo(null);setError(e.message)}});return()=>{live=false}},[token,refresh]);
 const a=info?.assinatura;const days=a?.expira_em?Math.max(0,Math.ceil((Date.parse(a.expira_em)-Date.now())/86400000)):null;
 return <section className="saas-summary" aria-label="Minha assinatura"><small>MINHA ASSINATURA</small>{error?<p role="alert">Não foi possível consultar o plano: {error}</p>:!info?<p>Consultando plano…</p>:!a?<p>Assinatura não encontrada.</p>:<><div className="plan-top"><h2>{a.nome}</h2><span className="plan-tag">{info.ativa?(a.status==='avaliacao'?'Em avaliação':'Ativa'):'Inativa'}</span></div><div className="saas-usage"><Usage label="Equipamentos" value={info.uso.equipamentos} limit={a.limite_equipamentos}/><Usage label="Usuários" value={info.uso.usuarios} limit={a.limite_usuarios}/></div>{a.expira_em&&<p>Vencimento: {new Date(a.expira_em).toLocaleDateString('pt-BR')} · {days} dias restantes</p>}{!info.ativa&&<p role="alert">A consulta permanece disponível. Alterações estão restritas.</p>}</>}</section>;
}
