import React from 'react';
import {Icone} from './Icone';
import {type Category} from './operations-shared';
type Link={page:string;label:string;description:string;admin?:boolean};
const groups:{name:string;icon:'monitor'|'cartaoContrato'|'ferramenta'|'usuarios';links:Link[]}[]=[
 {name:'Ativos e patrimônio',icon:'monitor',links:[{page:'equipamentos',label:'Equipamentos',description:'Cadastro, etiquetas QR, vínculos e movimentações.'},{page:'op_patrimonio',label:'Patrimônio e garantias',description:'Aquisições, garantias e vida útil.',admin:true},{page:'op_inventario',label:'Conferência de inventário',description:'Validação de ativos físicos e importação do coletor.',admin:true}]},
 {name:'Contratos e documentos',icon:'cartaoContrato',links:[{page:'contratos',label:'Contratos',description:'Todos os tipos de contratos, prazos e documentos.'},{page:'op_aditivo',label:'Aditivos contratuais',description:'Alterações contratuais, valores e novos prazos.',admin:true}]},
 {name:'Manutenção e software',icon:'ferramenta',links:[{page:'op_manutencao',label:'Manutenções',description:'Serviços preventivos, corretivos, custos e resultados.',admin:true},{page:'op_licenca',label:'Licenças de software',description:'Quantidade, utilização e renovações.',admin:true}]},
 {name:'Pessoas e fornecedores',icon:'usuarios',links:[{page:'responsaveis',label:'Responsáveis',description:'Pessoas, setores e unidades.'},{page:'op_termo',label:'Termos de responsabilidade',description:'Entregas, devoluções e aceites.'},{page:'op_fornecedor',label:'Fornecedores',description:'Contatos e dados comerciais.',admin:true},{page:'historico',label:'Histórico',description:'Ocorrências e movimentações dos equipamentos.'}]}
];
export function isOperational(page:string){return page==='operacoes'||groups.some(g=>g.links.some(l=>l.page===page));}
export function operationCategory(page:string):Category|undefined{return page.startsWith('op_')?page.slice(3) as Category:undefined;}
export function OperationalNavigation({page,admin,contracts,navigate}:{page:string;admin:boolean;contracts?:boolean;navigate:(page:string)=>void}){
 const visible=groups.map(g=>({...g,links:g.links.filter(l=>!l.admin||admin)})).filter(g=>g.links.length);
 if(page!=='operacoes'){
  const group=visible.find(g=>g.links.some(l=>l.page===page));
  return <nav className="op-breadcrumb" aria-label="Navegação operacional"><button onClick={()=>navigate('operacoes')} className="op-back">← Gestão operacional</button>{group&&<span aria-hidden="true"> / </span>}{group&&<span>{group.name}</span>}</nav>;
 }
 return <div className="op-hub">{visible.map(g=><section className="panel op-group" key={g.name}><h3><span className="op-group-icon"><Icone nome={g.icon}/></span>{g.name}</h3><div className="op-links">{g.links.map(l=><button key={l.page} className="op-link" onClick={()=>navigate(l.page)}><span><strong>{l.label}</strong><small>{(l.page==='contratos'||l.page==='op_aditivo')&&contracts===false?'Não incluído no plano atual':l.description}</small></span><span className="op-chevron" aria-hidden="true">›</span></button>)}</div></section>)}</div>;
}
