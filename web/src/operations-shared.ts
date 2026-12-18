export type Category='manutencao'|'patrimonio'|'licenca'|'termo'|'fornecedor'|'aditivo'|'inventario';
export type Field={key:string;label:string;kind?:'date'|'number'|'money'|'long'|'choice';choices?:string[];required?:boolean};
export type Spec={label:string;date?:string;value?:string;refs?:('equipamentos'|'responsaveis'|'contratos')[];fields:Field[];complete?:boolean};
export const specs:Record<Category,Spec>={
  manutencao:{label:'Manutenções',date:'Prazo / próxima manutenção',value:'Custo (R$)',refs:['equipamentos'],complete:true,fields:[{key:'tipo',label:'Tipo',kind:'choice',choices:['preventiva','corretiva'],required:true},{key:'descricao',label:'Serviço necessário',kind:'long',required:true},{key:'tecnico',label:'Técnico'},{key:'fornecedor',label:'Fornecedor'},{key:'resultado',label:'Resultado / serviço realizado',kind:'long'}]},
  patrimonio:{label:'Patrimônio e custos',date:'Vencimento da garantia',value:'Valor de aquisição (R$)',refs:['equipamentos'],fields:[{key:'aquisicao',label:'Data da aquisição',kind:'date',required:true},{key:'vida_meses',label:'Vida útil em meses',kind:'number',required:true},{key:'residual_centavos',label:'Valor residual (R$)',kind:'money',required:true},{key:'fornecedor',label:'Fornecedor'},{key:'centro_custo',label:'Centro de custo'},{key:'observacoes',label:'Observações',kind:'long'}]},
  licenca:{label:'Licenças de software',date:'Renovação / vencimento',value:'Custo da licença (R$)',fields:[{key:'fabricante',label:'Fabricante'},{key:'quantidade',label:'Quantidade contratada',kind:'number',required:true},{key:'utilizadas',label:'Quantidade em uso',kind:'number',required:true},{key:'fornecedor',label:'Fornecedor'},{key:'observacoes',label:'Observações (não informe chaves de licença)',kind:'long'}]},
  termo:{label:'Termos de responsabilidade',refs:['equipamentos','responsaveis'],fields:[{key:'tipo',label:'Tipo',kind:'choice',choices:['entrega','devolucao'],required:true},{key:'condicao',label:'Condição do equipamento e acessórios',kind:'long',required:true},{key:'declaracao',label:'Declaração a ser aceita',kind:'long',required:true}]},
  fornecedor:{label:'Fornecedores',fields:[{key:'documento',label:'CPF/CNPJ'},{key:'email',label:'E-mail'},{key:'telefone',label:'Telefone'},{key:'contato',label:'Pessoa de contato'},{key:'observacoes',label:'Observações',kind:'long'}]},
  aditivo:{label:'Aditivos de contratos',refs:['contratos'],date:'Novo prazo / vencimento',value:'Valor do aditivo (R$)',complete:true,fields:[{key:'numero',label:'Número do aditivo',required:true},{key:'descricao',label:'Alterações acordadas',kind:'long',required:true}]},
  inventario:{label:'Conferência de inventário',complete:true,fields:[{key:'hostname',label:'Hostname',required:true},{key:'serie',label:'Número de série'},{key:'fabricante',label:'Fabricante'},{key:'modelo',label:'Modelo'},{key:'sistema',label:'Sistema operacional'},{key:'observacoes',label:'Notas da conferência',kind:'long'}]}
};
export const categories=Object.keys(specs) as Category[];
export const statusLabels:Record<string,string>={aberto:'Aberto',concluido:'Concluído',arquivado:'Arquivado',aceito:'Aceito'};
export type OpsRow={id:string;categoria:Category;titulo:string;referencia:string;dados:Record<string,string|number>;prazo:string|null;valor_centavos:number|null;valor_estimado_centavos:number|null;estado:string;aceite_em:string|null;aceite_por:string|null;pode_aceitar:boolean;criado_em:string};
export type Results={itens:OpsRow[];mais:boolean};
export type Catalog={itens:{id:string;nome:string}[];mais:boolean};
export type Summary={manutencoes_abertas:number;licencas_alerta:number;garantias_alerta:number;termos_pendentes:number;atrasados:number;aquisicoes_centavos:string;manutencao_centavos:string;localizacoes:{localizacao:string;total:number}[]};
export const refLabels={equipamentos:'Equipamento',responsaveis:'Responsável',contratos:'Contrato'};
export type Ref=keyof typeof refLabels;
export type Draft=Record<string,string>;
export function maskDate(v:string){return v.replace(/\D/g,'').slice(0,8).replace(/^(\d{2})(\d)/,'$1/$2').replace(/^(\d{2}\/\d{2})(\d)/,'$1/$2');}
export function maskDocument(v:string){const d=v.replace(/\D/g,'').slice(0,14);return d.length<=11?d.replace(/^(\d{3})(\d)/,'$1.$2').replace(/^(\d{3}\.\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d{1,2})$/,'$1-$2'):d.replace(/^(\d{2})(\d)/,'$1.$2').replace(/^(\d{2}\.\d{3})(\d)/,'$1.$2').replace(/\.(\d{3})(\d)/,'.$1/$2').replace(/(\d{4})(\d{1,2})$/,'$1-$2');}
export function displayDate(v:string|null){return v?v.slice(0,10).split('-').reverse().join('/'):'—';}
function isoDate(v:string){if(!/^\d{2}\/\d{2}\/\d{4}$/.test(v))throw new Error('Preencha a data como DD/MM/AAAA.');return v.split('/').reverse().join('-');}
export function brl(v:number|string){return (Number(v)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});}
function cents(v:string){if(!/^\d+(,\d{1,2})?$/.test(v))throw new Error('Preencha o valor em reais, exemplo: 1250,50.');return Math.round(Number(v.replace(',','.'))*100);}
export function initialDraft(cat:Category,row?:OpsRow):Draft{
  const d:Draft={titulo:row?.titulo??'',prazo:row?.prazo?displayDate(row.prazo):'',valor_centavos:row?.valor_centavos!=null?(row.valor_centavos/100).toFixed(2).replace('.',','):''};
  for(const f of specs[cat].fields){const v=row?.dados[f.key];d[f.key]=v!=null?(f.kind==='date'?displayDate(String(v)):f.kind==='money'?(Number(v)/100).toFixed(2).replace('.',','):String(v)):f.choices?.[0]??'';}
  return d;
}
export function payload(cat:Category,d:Draft,refs:Partial<Record<Ref,string>>,editing=false){
  const s=specs[cat],dados:Record<string,string|number>={};
  if(!d.titulo.trim())throw new Error('Informe o título.');
  for(const f of s.fields){const v=(d[f.key]??'').trim();if(f.required&&!v)throw new Error('Preencha '+f.label+'.');dados[f.key]=f.kind==='date'?isoDate(v):f.kind==='money'?cents(v):f.kind==='number'?(/^\d+$/.test(v)?Number(v):NaN):v;if(typeof dados[f.key]==='number'&&!Number.isSafeInteger(dados[f.key]))throw new Error('Número inválido: '+f.label);}
  const base={titulo:d.titulo.trim(),dados,prazo:s.date&&d.prazo?isoDate(d.prazo):null,valor_centavos:s.value&&d.valor_centavos?cents(d.valor_centavos):null};
  if(editing)return base;
  for(const ref of s.refs??[]){if(!refs[ref])throw new Error('Selecione '+refLabels[ref]+'.');}
  return {...base,categoria:cat,equipamento_id:refs.equipamentos??null,responsavel_id:refs.responsaveis??null,contrato_id:refs.contratos??null};
}
export function fieldText(row:OpsRow,f:Field){const v=row.dados[f.key];return v==null||v===''?'—':f.kind==='date'?displayDate(String(v)):f.kind==='money'?brl(v):String(v);}
export function recordText(r:OpsRow){const s=specs[r.categoria];return [r.titulo,r.referencia,'Registro '+r.id,'Estado: '+statusLabels[r.estado],...s.fields.map(f=>f.label+': '+fieldText(r,f)),...(s.date?[[s.date,displayDate(r.prazo)].join(': ')]:[]),...(r.valor_centavos!=null?['Valor: '+brl(r.valor_centavos)]:[]),...(r.aceite_em?['Aceite registrado: '+new Date(r.aceite_em).toLocaleString('pt-BR')+' — '+r.aceite_por]:[]),'Registro operacional TechTag; não constitui assinatura digital certificada.'].filter(Boolean).join('\n');}
