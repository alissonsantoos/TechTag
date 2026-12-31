BEGIN;
-- Observações verificadas no Asaas: não substituem o registro de pagamentos confirmados.
CREATE TABLE IF NOT EXISTS saas_cobrancas_observadas (
 ambiente text NOT NULL CHECK (ambiente IN ('sandbox','production')),
 pagamento_id text NOT NULL,
 recorrencia_id uuid NOT NULL REFERENCES saas_recorrencias(id),
 valor_centavos integer NOT NULL CHECK (valor_centavos>0),
 vencimento date NOT NULL,
 status text NOT NULL CHECK (length(status) BETWEEN 1 AND 64),
 excluida boolean NOT NULL DEFAULT false,
 observado_em timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(ambiente,pagamento_id)
);
CREATE INDEX IF NOT EXISTS saas_cobrancas_recorrencia ON saas_cobrancas_observadas(recorrencia_id,vencimento) WHERE NOT excluida;
CREATE INDEX IF NOT EXISTS saas_cobrancas_abertas ON saas_cobrancas_observadas(ambiente,vencimento) WHERE NOT excluida AND status IN ('PENDING','OVERDUE');
CREATE INDEX IF NOT EXISTS saas_pagamentos_recorrencia_confirmados ON saas_recorrencia_pagamentos(ambiente,confirmado_em) WHERE status IN ('RECEIVED','CONFIRMED');
ALTER TABLE saas_recorrencias ADD COLUMN IF NOT EXISTS financeiro_conciliado_em timestamptz;
ALTER TABLE saas_cobrancas_observadas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON saas_cobrancas_observadas FROM PUBLIC;
COMMIT;
