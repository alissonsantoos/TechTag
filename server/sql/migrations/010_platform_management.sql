BEGIN;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS excluido_em timestamptz;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS senha_alterada_em timestamptz;
CREATE TABLE IF NOT EXISTS platform_usuario_auditoria (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor_id uuid NOT NULL, usuario_id uuid NOT NULL, instituicao_id uuid NOT NULL,
 acao text NOT NULL, antes jsonb NOT NULL, depois jsonb NOT NULL,
 criado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE platform_usuario_auditoria ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform_usuario_auditoria FROM PUBLIC;
COMMIT;
