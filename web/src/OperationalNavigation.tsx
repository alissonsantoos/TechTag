import React,{useState,useEffect} from 'react';
import {OperationsSummary} from './Operations';
import {Icone,type NomeIcone} from './Icone';
import {type Category} from './operations-shared';
type Link={page:string;label:string;description:string;icon:NomeIcone;admin?:boolean};
const normalized=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const groups:{name:string;icon:'monitor'|'cartaoContrato'|'ferramenta'|'usuarios';links:Link[]}[]=[
 {name:'Ativos e patrimônio',icon:'monitor',links:[{page:'equipamentos',label:'Equipamentos',description:'Cadastro e etiquetas QR',icon:'monitor'},{page:'op_patrimonio',label:'Patrimônio e garantias',description:'Aquisições e garantias',icon:'etiqueta',admin:true},{page:'op_rede',label:'Inventário automático',description:'Descoberta de máquinas do domínio e hardware',icon:'monitor',admin:true},{page:'op_inventario',label:'Conferência de inventário',description:'Conferir e importar ativos',icon:'check',admin:true}]},
 {name:'Contratos e documentos',icon:'cartaoContrato',links:[{page:'contratos',label:'Contratos',description:'Prazos e documentos',icon:'cartaoContrato'},{page:'op_aditivo',label:'Aditivos contratuais',description:'Alterações e valores',icon:'editar',admin:true}]},
 {name:'Manutenção e software',icon:'ferramenta',links:[{page:'op_manutencao',label:'Manutenções',description:'Prevenção e reparos',icon:'ferramenta',admin:true},{page:'op_licenca',label:'Licenças de software',description:'Uso e renovações',icon:'chip',admin:true}]},
 {name:'Pessoas e fornecedores',icon:'usuarios',links:[{page:'responsaveis',label:'Responsáveis',description:'Pessoas e setores',icon:'usuario'},{page:'op_termo',label:'Termos de responsabilidade',description:'Entregas e aceites',icon:'arquivo'},{page:'op_fornecedor',label:'Fornecedores',description:'Contatos e dados comerciais',icon:'predio',admin:true},{page:'historico',label:'Histórico',description:'Ocorrências e movimentos',icon:'relogio'}]}
];
export function isOperational(page:string){return page==='operacoes'||groups.some(g=>g.links.some(l=>l.page===page));}
export function operationCategory(page:string):Category|undefined{return page.startsWith('op_')&&page!=='op_rede'?page.slice(3) as Category:undefined;}
export function OperationalNavigation({page,admin,contracts,network,navigate}:{page:string;admin:boolean;contracts?:boolean;network?:boolean;navigate:(page:string)=>void}){
 const [search,setSearch]=useState('');
 const visible=groups.map(g=>({...g,links:g.links.filter(l=>!l.admin||admin)})).filter(g=>g.links.length);
 if(page!=='operacoes'){
  const group=visible.find(g=>g.links.some(l=>l.page===page));
  return <nav className="op-breadcrumb" aria-label="Navegação operacional"><button onClick={()=>navigate('operacoes')} className="op-back">← Gestão operacional</button>{group&&<span aria-hidden="true"> / </span>}{group&&<span>{group.name}</span>}</nav>;
 }
 const query=normalized(search);
 const filtered=visible.map(g=>({...g,links:g.links.filter(l=>normalized([g.name,l.label,l.description].join(' ')).includes(query))})).filter(g=>g.links.length);
 return <div className="op-module-view">
  <div className="op-module-search">
   <div className="op-module-search-field"><Icone nome="busca" tamanho={19}/><input type="search" aria-label="Buscar módulo" placeholder="Buscar módulo..." value={search} onChange={e=>setSearch(e.target.value)}/>{search&&<button type="button" aria-label="Limpar busca de módulos" onClick={()=>setSearch('')}><Icone nome="fechar" tamanho={17}/></button>}</div>
   {query&&<small role="status">{filtered.reduce((n,g)=>n+g.links.length,0)} módulos encontrados</small>}
  </div>
  {filtered.length?<div className="op-hub op-hub-v2">{filtered.map(g=><section className="panel op-group op-group-v2" key={g.name}>
   <div className="op-group-heading"><span className={'op-group-icon op-group-icon-'+g.icon}><Icone nome={g.icon} tamanho={20}/></span><h3>{g.name}</h3></div>
   <div className="op-links">{g.links.map(l=>{const locked=(l.page==='contratos'||l.page==='op_aditivo')&&contracts===false||l.page==='op_rede'&&network===false;return <button type="button" key={l.page} className={'op-link'+(locked?' op-link-locked':'')} aria-label={l.label+(locked?' — não incluído no plano atual':'')} onClick={()=>navigate(l.page)}><span className="op-link-top"><span className="op-link-icon"><Icone nome={l.icon} tamanho={19}/></span><Icone nome={locked?'cadeado':'direita'} tamanho={16}/></span><span className="op-link-copy"><strong>{l.label}</strong><small>{locked?'Não incluído no plano atual':l.description}</small></span></button>})}</div>
  </section>)}</div>:<section className="panel op-module-empty"><Icone nome="busca" tamanho={26}/><strong>Nenhum módulo encontrado</strong><button type="button" onClick={()=>setSearch('')}>Limpar busca</button></section>}
 </div>;
}

export function OperationalHub({admin,contracts,network,token,navigate}:{admin:boolean;contracts?:boolean;network?:boolean;token:string;navigate:(page:string)=>void}){
 const [view,setView]=useState<'modules'|'indicators'>(()=>{try{return sessionStorage.getItem('techtag-web-operations-view')==='indicators'?'indicators':'modules'}catch{return 'modules'}});
 const indicators=admin&&view==='indicators';
 useEffect(()=>{try{sessionStorage.setItem('techtag-web-operations-view',indicators?'indicators':'modules')}catch{/* Storage is optional. */}},[indicators]);
 return <div className="ops-area operational-hub">
  {admin&&<div className="op-hub-toolbar">
   <div className="op-hub-tabs" role="group" aria-label="Seções de gestão operacional"><button type="button" aria-pressed={!indicators} onClick={()=>setView('modules')}><Icone nome="mais" tamanho={18}/> Módulos</button><button type="button" aria-pressed={indicators} onClick={()=>setView('indicators')}><Icone nome="grafico" tamanho={18}/> Indicadores</button></div>
  </div>}
  {indicators?<OperationsSummary token={token} onNavigate={navigate}/>:<OperationalNavigation page="operacoes" admin={admin} contracts={contracts} network={network} navigate={navigate}/>}
 </div>;
}
