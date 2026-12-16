CREATE TABLE IF NOT EXISTS saas_solicitacoes (
 id uuid PRIMARY KEY, instituicao_id uuid NOT NULL REFERENCES instituicoes(id) ON DELETE CASCADE, usuario_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, plano_codigo text NOT NULL REFERENCES planos(codigo), status text NOT NULL DEFAULT 'pendente' CHECK(status IN ('pendente','encerrada')), criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS saas_solicitacao_pendente ON saas_solicitacoes(instituicao_id) WHERE status='pendente';
ALTER TABLE saas_solicitacoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON saas_solicitacoes FROM PUBLIC;
