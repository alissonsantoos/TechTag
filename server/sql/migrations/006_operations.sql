BEGIN;
CREATE TABLE IF NOT EXISTS operacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instituicao_id uuid NOT NULL REFERENCES instituicoes(id) ON DELETE CASCADE,
  categoria text NOT NULL CHECK (categoria IN ('manutencao','patrimonio','licenca','termo','fornecedor','aditivo','inventario')),
  titulo text NOT NULL CHECK (length(titulo) BETWEEN 1 AND 160),
  equipamento_id uuid,
  responsavel_id uuid,
  contrato_id uuid,
  referencia text NOT NULL DEFAULT '',
  dados jsonb NOT NULL CHECK (jsonb_typeof(dados)='object'),
  prazo date,
  valor_centavos bigint CHECK (valor_centavos BETWEEN 0 AND 100000000000),
  estado text NOT NULL DEFAULT 'aberto' CHECK (estado IN ('aberto','concluido','arquivado','aceito')),
  destinatario_id uuid,
  aceite_em timestamptz,
  aceite_por text,
  criado_por uuid NOT NULL,
  atualizado_por uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (equipamento_id,instituicao_id) REFERENCES equipamentos(id,instituicao_id) ON DELETE SET NULL (equipamento_id),
  FOREIGN KEY (responsavel_id,instituicao_id) REFERENCES responsaveis(id,instituicao_id) ON DELETE SET NULL (responsavel_id),
  FOREIGN KEY (contrato_id,instituicao_id) REFERENCES contratos(id,instituicao_id) ON DELETE SET NULL (contrato_id)
);
CREATE INDEX IF NOT EXISTS idx_operacoes_tenant_categoria ON operacoes(instituicao_id,categoria,criado_em DESC,id DESC);
CREATE INDEX IF NOT EXISTS idx_operacoes_tenant_prazo ON operacoes(instituicao_id,prazo) WHERE estado='aberto';
CREATE INDEX IF NOT EXISTS idx_operacoes_destinatario ON operacoes(instituicao_id,destinatario_id) WHERE categoria='termo';
CREATE UNIQUE INDEX IF NOT EXISTS idx_operacoes_patrimonio_ativo ON operacoes(instituicao_id,equipamento_id) WHERE categoria='patrimonio' AND estado='aberto';
CREATE UNIQUE INDEX IF NOT EXISTS idx_operacoes_inventario_aberto ON operacoes(instituicao_id,lower(dados->>'hostname')) WHERE categoria='inventario' AND estado='aberto';
CREATE TABLE IF NOT EXISTS operacoes_auditoria (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  instituicao_id uuid NOT NULL REFERENCES instituicoes(id) ON DELETE CASCADE,
  operacao_id uuid NOT NULL,
  usuario_id uuid NOT NULL,
  acao text NOT NULL,
  anterior jsonb,
  posterior jsonb NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_operacoes_auditoria ON operacoes_auditoria(instituicao_id,operacao_id,criado_em DESC);
CREATE OR REPLACE FUNCTION techtag_operacao_auditar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='UPDATE' THEN
    INSERT INTO operacoes_auditoria(instituicao_id,operacao_id,usuario_id,acao,anterior,posterior)
    VALUES (NEW.instituicao_id,NEW.id,NEW.atualizado_por,'atualizacao',to_jsonb(OLD),to_jsonb(NEW));
  ELSE
    INSERT INTO operacoes_auditoria(instituicao_id,operacao_id,usuario_id,acao,posterior)
    VALUES (NEW.instituicao_id,NEW.id,NEW.criado_por,'criacao',to_jsonb(NEW));
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS techtag_operacao_auditoria ON operacoes;
CREATE TRIGGER techtag_operacao_auditoria AFTER INSERT OR UPDATE ON operacoes FOR EACH ROW EXECUTE FUNCTION techtag_operacao_auditar();
ALTER TABLE operacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE operacoes_auditoria ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON operacoes,operacoes_auditoria FROM PUBLIC;
-- The central API role owns these tables; neither Supabase client role should access them directly.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
    EXECUTE 'REVOKE ALL ON operacoes, operacoes_auditoria FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
    EXECUTE 'REVOKE ALL ON operacoes, operacoes_auditoria FROM authenticated';
  END IF;
END $$;
COMMIT;
