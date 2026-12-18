-- Aditiva: mantém os contratos anteriores como locação e preserva documentos, vínculos e IDs.
BEGIN;
ALTER TABLE contratos ADD COLUMN IF NOT EXISTS tipo_contrato text NOT NULL DEFAULT 'locacao';
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='contratos'::regclass AND conname='contratos_tipo_contrato_check') THEN
  ALTER TABLE contratos ADD CONSTRAINT contratos_tipo_contrato_check CHECK (tipo_contrato IN ('locacao', 'prestacao_servicos', 'manutencao', 'licenciamento', 'comodato', 'compra', 'suporte', 'outros'));
 END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_contratos_instituicao_tipo ON contratos(instituicao_id,tipo_contrato);
CREATE OR REPLACE FUNCTION techtag_guard_contract_kind() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.tipo_contrato IS DISTINCT FROM OLD.tipo_contrato AND NEW.tipo_contrato <> 'locacao' AND EXISTS (
   SELECT 1 FROM equipamentos WHERE contrato_id=NEW.id AND instituicao_id=NEW.instituicao_id AND tipo='Locado'
 ) THEN RAISE EXCEPTION 'CONTRATO_LOCACAO_VINCULADO'; END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS techtag_guard_contract_kind ON contratos;
CREATE TRIGGER techtag_guard_contract_kind BEFORE UPDATE OF tipo_contrato ON contratos FOR EACH ROW EXECUTE FUNCTION techtag_guard_contract_kind();
CREATE OR REPLACE FUNCTION techtag_guard_rental_link() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE kind text;
BEGIN
 IF NEW.tipo='Locado' AND NEW.contrato_id IS NOT NULL THEN
  IF TG_OP='UPDATE' THEN
   IF NEW.contrato_id IS NOT DISTINCT FROM OLD.contrato_id AND NEW.tipo IS NOT DISTINCT FROM OLD.tipo AND NEW.instituicao_id IS NOT DISTINCT FROM OLD.instituicao_id THEN RETURN NEW; END IF;
  END IF;
  SELECT tipo_contrato INTO kind FROM contratos WHERE id=NEW.contrato_id AND instituicao_id=NEW.instituicao_id FOR UPDATE;
  IF kind IS DISTINCT FROM 'locacao' THEN RAISE EXCEPTION 'CONTRATO_NAO_LOCACAO'; END IF;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS techtag_guard_rental_link ON equipamentos;
CREATE TRIGGER techtag_guard_rental_link BEFORE INSERT OR UPDATE OF contrato_id,tipo,instituicao_id ON equipamentos FOR EACH ROW EXECUTE FUNCTION techtag_guard_rental_link();
COMMIT;
