import {z} from 'zod';
import {billingConfig} from './billing-policy.js';

// Read-only financial view. Confirmed receipts are the existing authenticated ledger;
// pending invoices come exclusively from verified provider responses. Sandbox and
// production are never summed together. No access changes happen in these reads.
const nowMonth=()=>{const p=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',year:'numeric',month:'2-digit'}).formatToParts(new Date());return p.find(x=>x.type==='year').value+'-'+p.find(x=>x.type==='month').value};
const month=z.string().regex(/^(20\d{2}|2100)-(0[1-9]|1[0-2])$/);
const common=z.object({ambiente:z.enum(['production','sandbox']).default('production'),mes:month.optional()});
const paging={q:z.string().trim().max(150).default(''),offset:z.coerce.number().int().min(0).max(100000).default(0)};
const paid="('RECEIVED','CONFIRMED')";
const today="(now() AT TIME ZONE 'America/Bahia')::date";
// Entries already in the confirmed ledger always take precedence over observations.
// The old one-off checkout operated only in Sandbox; its pending record has no
// authenticated due date, so it is never reported as an overdue payment.
const entries=`
WITH entradas AS (
 SELECT p.pagamento_id,r.instituicao_id,r.id AS recorrencia_id,r.plano_codigo,p.valor_centavos,p.vencimento,p.status,p.confirmado_em,p.atualizado_em AS observado_em,
 CASE WHEN p.status IN ${paid} THEN 'recebida' ELSE 'revisao' END AS situacao,'recorrencia' AS origem
 FROM saas_recorrencia_pagamentos p JOIN saas_recorrencias r ON r.id=p.recorrencia_id WHERE p.ambiente=$1 AND r.ambiente=$1
 UNION ALL
 SELECT o.pagamento_id,r.instituicao_id,r.id,r.plano_codigo,o.valor_centavos,o.vencimento,o.status,NULL::timestamptz,o.observado_em,
 CASE WHEN o.excluida OR r.status='cancelada' THEN 'encerrada' WHEN r.status='revisao' THEN 'revisao'
 WHEN o.status IN ('PENDING','OVERDUE') AND (o.vencimento<${today} OR o.status='OVERDUE') THEN 'vencida'
 WHEN o.status IN ('PENDING','OVERDUE') THEN 'aberta' ELSE 'revisao' END,'recorrencia'
 FROM saas_cobrancas_observadas o JOIN saas_recorrencias r ON r.id=o.recorrencia_id
 WHERE o.ambiente=$1 AND r.ambiente=$1 AND NOT EXISTS(SELECT 1 FROM saas_recorrencia_pagamentos p WHERE p.ambiente=o.ambiente AND p.pagamento_id=o.pagamento_id)
 UNION ALL
 SELECT p.pagamento_id,p.instituicao_id,NULL::uuid,p.plano_codigo,p.valor_centavos,NULL::date,'RECEIVED',p.confirmado_em,p.confirmado_em,'recebida','checkout_anterior'
 FROM saas_pagamentos p WHERE $1='sandbox' AND NOT EXISTS(SELECT 1 FROM saas_recorrencia_pagamentos r WHERE r.ambiente='sandbox' AND r.pagamento_id=p.pagamento_id)
 UNION ALL
 SELECT COALESCE(c.pagamento_id,c.referencia::text),c.instituicao_id,NULL::uuid,c.plano_codigo,COALESCE(c.valor_centavos,0),NULL::date,'PENDING_UNVERIFIED',NULL::timestamptz,c.criado_em,'revisao','checkout_anterior'
 FROM saas_checkout c WHERE $1='sandbox'
), periodo AS (
 SELECT ($2||'-01')::date AS inicio, (($2||'-01')::date+interval '1 month')::date AS fim
)
`;
const confirmationDate="(confirmado_em AT TIME ZONE 'America/Bahia')::date";
const inMonth=`${confirmationDate}>=(SELECT inicio FROM periodo) AND ${confirmationDate}<(SELECT fim FROM periodo)`;
const clients=`, rec AS (
 SELECT DISTINCT ON (instituicao_id) id,instituicao_id,status,plano_codigo,valor_centavos,periodo_pago_ate,financeiro_conciliado_em
 FROM saas_recorrencias WHERE ambiente=$1 ORDER BY instituicao_id,(status<>'cancelada') DESC,criado_em DESC,id
), saldo AS (
 SELECT instituicao_id,
 COALESCE(sum(valor_centavos) FILTER(WHERE situacao='aberta'),0)::float8 AS em_aberto_centavos,
 COALESCE(sum(valor_centavos) FILTER(WHERE situacao='vencida'),0)::float8 AS vencido_centavos,
 count(*) FILTER(WHERE situacao='vencida')::int AS cobrancas_vencidas,
 count(*) FILTER(WHERE situacao='revisao')::int AS cobrancas_revisao,
 max(confirmado_em) FILTER(WHERE situacao='recebida') AS ultimo_pagamento,
 COALESCE(sum(valor_centavos) FILTER(WHERE situacao='recebida' AND ${inMonth}),0)::float8 AS recebido_mes_centavos,
 min(vencimento) FILTER(WHERE situacao IN ('aberta','vencida')) AS proximo_vencimento
 FROM entradas GROUP BY instituicao_id
), base_clientes AS (
 SELECT i.id,i.nome,a.plano_codigo,p.nome AS plano_nome,p.preco_centavos,a.status AS assinatura_status,a.expira_em,
 rec.id AS recorrencia_id,rec.status AS recorrencia_status,rec.plano_codigo AS plano_cobranca,rec.periodo_pago_ate,rec.financeiro_conciliado_em,
 COALESCE(s.em_aberto_centavos,0)::float8 AS em_aberto_centavos,COALESCE(s.vencido_centavos,0)::float8 AS vencido_centavos,
 COALESCE(s.cobrancas_vencidas,0)::int AS cobrancas_vencidas,COALESCE(s.cobrancas_revisao,0)::int AS cobrancas_revisao,
 s.ultimo_pagamento,COALESCE(s.recebido_mes_centavos,0)::float8 AS recebido_mes_centavos,s.proximo_vencimento,
 CASE WHEN a.plano_codigo='pendente' THEN 'selecao' WHEN a.status='suspensa' THEN 'suspenso' WHEN a.status='cancelada' THEN 'cancelado'
 WHEN a.status IN ('ativa','avaliacao') AND (a.expira_em IS NULL OR a.expira_em>now()) THEN 'liberado'
 WHEN a.expira_em<=now() THEN 'vencido' ELSE 'suspenso' END AS acesso
 FROM instituicoes i JOIN assinaturas a ON a.instituicao_id=i.id JOIN planos p ON p.codigo=a.plano_codigo
 LEFT JOIN rec ON rec.instituicao_id=i.id LEFT JOIN saldo s ON s.instituicao_id=i.id
), clientes AS (
 SELECT b.*,CASE
 WHEN recorrencia_status='revisao' THEN 'revisao'
 WHEN cobrancas_vencidas>0 THEN 'atraso'
 WHEN recorrencia_id IS NOT NULL AND periodo_pago_ate>now() AND acesso='liberado' AND plano_codigo=plano_cobranca AND ultimo_pagamento IS NOT NULL THEN 'em_dia'
 WHEN recorrencia_status IN ('reservada','pendente') THEN 'aguardando'
 WHEN recorrencia_status='ativa' AND periodo_pago_ate<=now() THEN 'revisao'
 WHEN recorrencia_status='cancelada' THEN 'encerrada'
 WHEN cobrancas_revisao>0 THEN 'revisao'
 WHEN plano_codigo IN ('free','legado') THEN 'isento'
 ELSE 'sem_cobranca' END AS financeiro
 FROM base_clientes b
)
`;

function params(input){return [input.ambiente,input.mes||nowMonth()]}
export function installFinancialDashboard(app,pool,auth,guard,noStore,wrap){
 app.get('/api/platform/financeiro',auth,guard,noStore,wrap(async(req,res)=>{
  const input=common.parse(req.query),args=params(input),cfg=billingConfig();
  const summary=(await pool.query(entries+clients+`
  SELECT (SELECT COALESCE(sum(valor_centavos),0)::float8 FROM entradas WHERE situacao='recebida' AND ${inMonth}) AS recebido_centavos,
  (SELECT COALESCE(sum(valor_centavos),0)::float8 FROM entradas WHERE situacao='aberta') AS em_aberto_centavos,
  (SELECT COALESCE(sum(valor_centavos),0)::float8 FROM entradas WHERE situacao='vencida') AS vencido_centavos,
  count(*) FILTER(WHERE financeiro='em_dia')::int AS clientes_em_dia,
  count(*) FILTER(WHERE financeiro='atraso')::int AS clientes_em_atraso,
  count(*) FILTER(WHERE financeiro='aguardando')::int AS clientes_aguardando,
  count(*) FILTER(WHERE financeiro='revisao')::int AS clientes_revisao,
  count(*) FILTER(WHERE acesso='vencido' AND preco_centavos>0 AND recorrencia_id IS NOT NULL)::int AS acessos_vencidos,
  count(*) FILTER(WHERE recorrencia_status<>'cancelada' AND (financeiro_conciliado_em IS NULL OR financeiro_conciliado_em<now()-interval '12 hours'))::int AS conciliacao_pendente,
  max(financeiro_conciliado_em) AS ultima_conciliacao
  FROM clientes`,args)).rows[0];
  const trend=(await pool.query(entries+`
   SELECT to_char(m.mes,'YYYY-MM') AS mes,COALESCE(sum(e.valor_centavos),0)::float8 AS valor_centavos
   FROM generate_series((SELECT inicio FROM periodo)-interval '5 months',(SELECT inicio FROM periodo),interval '1 month') m(mes)
   LEFT JOIN entradas e ON e.situacao='recebida' AND ${confirmationDate}>=m.mes AND ${confirmationDate}<m.mes+interval '1 month'
   GROUP BY m.mes ORDER BY m.mes`,args)).rows;
  res.json({ambiente:args[0],mes:args[1],configurado:cfg.configured&&cfg.mode===args[0],ambiente_integracao:cfg.mode,atualizado_em:new Date().toISOString(),indicadores:summary,evolucao:trend});
 }));
 app.get('/api/platform/financeiro/clientes',auth,guard,noStore,wrap(async(req,res)=>{
  const input=common.extend({...paging,filtro:z.enum(['todos','em_dia','atraso','aguardando','revisao','encerrada','isento','sem_cobranca','acesso_vencido']).default('todos')}).parse(req.query),args=params(input),cfg=billingConfig();
  const rows=(await pool.query(entries+clients+`SELECT * FROM clientes
   WHERE ($3='' OR strpos(lower(nome),lower($3))>0) AND ($4='todos' OR financeiro=$4 OR ($4='acesso_vencido' AND acesso='vencido' AND preco_centavos>0 AND recorrencia_id IS NOT NULL))
   ORDER BY CASE financeiro WHEN 'atraso' THEN 0 WHEN 'revisao' THEN 1 WHEN 'aguardando' THEN 2 WHEN 'em_dia' THEN 3 ELSE 4 END,nome,id LIMIT 51 OFFSET $5`,[...args,input.q,input.filtro,input.offset])).rows;
  res.json({itens:rows.slice(0,50).map(r=>({...r,gerenciavel:!!r.recorrencia_id&&r.recorrencia_status!=='cancelada'&&cfg.configured&&cfg.mode===args[0]})),mais:rows.length>50});
 }));
 app.get('/api/platform/financeiro/cobrancas',auth,guard,noStore,wrap(async(req,res)=>{
  const input=common.extend({...paging,filtro:z.enum(['todos','recebida','aberta','vencida','revisao','encerrada']).default('todos')}).parse(req.query),args=params(input);
  const rows=(await pool.query(entries+`SELECT e.*,i.nome AS instituicao FROM entradas e JOIN instituicoes i ON i.id=e.instituicao_id
   WHERE ($3='' OR strpos(lower(i.nome),lower($3))>0) AND ($4='todos' OR e.situacao=$4)
   AND (e.situacao<>'recebida' OR (${inMonth}))
   ORDER BY CASE e.situacao WHEN 'vencida' THEN 0 WHEN 'aberta' THEN 1 WHEN 'revisao' THEN 2 WHEN 'recebida' THEN 3 ELSE 4 END,
   COALESCE(e.confirmado_em,e.observado_em) DESC,e.pagamento_id LIMIT 51 OFFSET $5`,[...args,input.q,input.filtro,input.offset])).rows;
  res.json({itens:rows.slice(0,50),mais:rows.length>50});
 }));
}
