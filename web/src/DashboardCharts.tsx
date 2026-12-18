import React from 'react';
import type {Registro} from './api';
import {Icone} from './Icone';

const statusItems = [
 {key:'em_uso',label:'Em uso',color:'var(--chart-use)'},
 {key:'estoque',label:'Em estoque',color:'var(--chart-stock)'},
 {key:'manutencao',label:'Em manutenção',color:'var(--chart-maintenance)'},
 {key:'baixado',label:'Baixados',color:'var(--chart-retired)'},
];
const formatCount=(n:number)=>n.toLocaleString('pt-BR');
const percentage=(n:number,total:number)=>total?Math.round(n*100/total):0;

export function DashboardCharts({rows,onEquipment}:{rows:Registro[];onEquipment:()=>void}){
 const total=rows.length;
 const statuses=statusItems.map(s=>({...s,count:0}));
 const categories=new Map<string,number>();
 let otherStatuses=0;
 for(const r of rows){
  const status=statuses.find(s=>s.key===r.status);
  if(status)status.count++;else otherStatuses++;
  const category=String(r.tipo_equipamento??'').trim()||'Não informada';
  categories.set(category,(categories.get(category)??0)+1);
 }
 if(otherStatuses)statuses.push({key:'other',label:'Outras situações',color:'var(--chart-other)',count:otherStatuses});
 let offset=0;
 const stops=statuses.filter(s=>s.count>0).map(s=>{const start=offset;offset+=s.count/total*100;return s.color+' '+start+'% '+offset+'%'});
 const gradient=!total?'var(--line)':stops.length===1?statuses.find(s=>s.count>0)!.color:'conic-gradient('+stops.join(',')+')';
 const sorted=[...categories.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'pt-BR'));
 const shown=sorted.length>6?[...sorted.slice(0,5),['Outras categorias',sorted.slice(5).reduce((sum,entry)=>sum+entry[1],0)] as [string,number]]:sorted;
 const max=Math.max(1,...shown.map(x=>x[1]));
 return <div className="dashboard-charts" aria-label="Análise visual do inventário">
  <section className="panel chart-panel">
   <div className="chart-heading"><div><h3>Situação dos ativos</h3><p>Distribuição atual do inventário</p></div><span className="chart-heading-icon"><Icone nome="monitor" tamanho={19}/></span></div>
   <div className="chart-donut-layout">
    <div className="chart-donut" style={{background:gradient}} aria-hidden="true"><div className="chart-donut-center"><strong>{formatCount(total)}</strong><span>ativos</span></div></div>
    <ul className="chart-legend" aria-label="Quantidade por situação">{statuses.map(s=><li key={s.key}><span className="chart-dot" style={{background:s.color}}/><span>{s.label}</span><strong>{formatCount(s.count)}</strong><span className="chart-percent">{percentage(s.count,total)}%</span></li>)}</ul>
   </div>
   {!total&&<p className="chart-empty-note">Nenhum equipamento cadastrado.</p>}
  </section>
  <section className="panel chart-panel">
   <div className="chart-heading"><div><h3>Ativos por categoria</h3><p>Tipos de equipamentos cadastrados</p></div><span className="chart-heading-icon"><Icone nome="chip" tamanho={19}/></span></div>
   {shown.length?<ul className="chart-category-list" aria-label="Quantidade por categoria">{shown.map(([label,count],i)=><li key={i}><div className="chart-category-label"><span title={label}>{label}</span><strong>{formatCount(count)}</strong></div><div className="chart-track" aria-hidden="true"><span style={{width:(count/max*100)+'%'}}/></div></li>)}</ul>:<div className="chart-empty"><Icone nome="monitor" tamanho={28}/><strong>Sem equipamentos</strong><p>Cadastre seus ativos para visualizar a distribuição por categoria.</p></div>}
   <div className="chart-footer"><button type="button" className="chart-link" onClick={onEquipment}>Ver equipamentos <Icone nome="direita" tamanho={16}/></button></div>
  </section>
 </div>;
}
