BEGIN;
CREATE TABLE IF NOT EXISTS saas_aceites (
 id uuid PRIMARY KEY,
 instituicao_id uuid NOT NULL REFERENCES instituicoes(id),
 usuario_id uuid NOT NULL REFERENCES usuarios(id),
 ambiente text NOT NULL CHECK (ambiente IN ('sandbox','production')),
 plano_codigo text NOT NULL REFERENCES planos(codigo),
 valor_centavos integer NOT NULL CHECK(valor_centavos>=0),
 versao text NOT NULL,
 documento text NOT NULL,
 documento_hash text NOT NULL,
 aceito_em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS saas_recorrencias (
 id uuid PRIMARY KEY,
 instituicao_id uuid NOT NULL REFERENCES instituicoes(id),
 ambiente text NOT NULL CHECK (ambiente IN ('sandbox','production')),
 plano_codigo text NOT NULL REFERENCES planos(codigo),
 plano_anterior text NOT NULL REFERENCES planos(codigo),
 valor_centavos integer NOT NULL CHECK(valor_centavos>0),
 aceite_id uuid NOT NULL REFERENCES saas_aceites(id),
 customer_id text,
 subscription_id text,
 status text NOT NULL CHECK(status IN ('reservada','pendente','ativa','revisao','cancelada')),
 primeiro_vencimento date NOT NULL,
 pagamento_atual text,
 url text,
 periodo_pago_ate timestamptz,
 criado_em timestamptz NOT NULL DEFAULT now(),
 verificado_em timestamptz,
 UNIQUE(ambiente,subscription_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS saas_recorrencia_aberta ON saas_recorrencias(instituicao_id,ambiente) WHERE status<>'cancelada';
CREATE INDEX IF NOT EXISTS saas_recorrencia_conciliar ON saas_recorrencias(ambiente,verificado_em) WHERE status<>'cancelada';
CREATE TABLE IF NOT EXISTS saas_recorrencia_pagamentos (
 ambiente text NOT NULL CHECK (ambiente IN ('sandbox','production')),
 pagamento_id text NOT NULL,
 recorrencia_id uuid NOT NULL REFERENCES saas_recorrencias(id),
 valor_centavos integer NOT NULL CHECK(valor_centavos>0),
 vencimento date NOT NULL,
 status text NOT NULL,
 periodo_ate timestamptz NOT NULL,
 confirmado_em timestamptz,
 atualizado_em timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(ambiente,pagamento_id),
 UNIQUE(recorrencia_id,vencimento)
);
ALTER TABLE saas_aceites ENABLE ROW LEVEL SECURITY;
ALTER TABLE saas_recorrencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE saas_recorrencia_pagamentos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON saas_aceites,saas_recorrencias,saas_recorrencia_pagamentos FROM PUBLIC;
COMMIT;
