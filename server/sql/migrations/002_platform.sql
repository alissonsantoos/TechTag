CREATE TABLE IF NOT EXISTS saas_auditoria(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,actor_id uuid NOT NULL,instituicao_id uuid NOT NULL,antes jsonb,depois jsonb NOT NULL,criado_em timestamptz NOT NULL DEFAULT now());
ALTER TABLE saas_auditoria ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON saas_auditoria FROM PUBLIC;
