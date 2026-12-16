BEGIN;
CREATE TABLE IF NOT EXISTS planos (
 codigo text PRIMARY KEY, nome text NOT NULL, preco_centavos integer NOT NULL CHECK(preco_centavos>=0),
 limite_equipamentos integer CHECK(limite_equipamentos>0), limite_usuarios integer CHECK(limite_usuarios>0), contratos boolean NOT NULL, documentos boolean NOT NULL, equipe boolean NOT NULL, publico boolean NOT NULL DEFAULT true
);
INSERT INTO planos VALUES ('free','Free',0,20,1,false,false,false,true),('individual','Individual',2990,150,1,false,false,false,true),('professional','Professional',7990,500,4,true,true,true,true),('enterprise','Enterprise',19990,3000,15,true,true,true,true),('legado','Legado',0,NULL,NULL,true,true,true,false) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS assinaturas (
 instituicao_id uuid PRIMARY KEY REFERENCES instituicoes(id) ON DELETE CASCADE,
 plano_codigo text NOT NULL REFERENCES planos(codigo), status text NOT NULL CHECK(status IN ('avaliacao','ativa','cancelada','suspensa')),
 expira_em timestamptz, criado_em timestamptz NOT NULL DEFAULT now(), CHECK(status <> 'avaliacao' OR expira_em IS NOT NULL)
);
ALTER TABLE planos ENABLE ROW LEVEL SECURITY;
ALTER TABLE assinaturas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON planos, assinaturas FROM PUBLIC;
INSERT INTO assinaturas(instituicao_id,plano_codigo,status) SELECT id,'legado','ativa' FROM instituicoes ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION saas_nova_instituicao() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 INSERT INTO assinaturas(instituicao_id,plano_codigo,status,expira_em) VALUES(NEW.id,CASE WHEN NEW.tipo='profissional' THEN 'professional' ELSE 'individual' END,'avaliacao',now()+interval '30 days'); RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS saas_nova_instituicao ON instituicoes;
CREATE TRIGGER saas_nova_instituicao AFTER INSERT ON instituicoes FOR EACH ROW EXECUTE FUNCTION saas_nova_instituicao();
ALTER TABLE equipamentos ADD COLUMN IF NOT EXISTS excluido_em timestamptz;
CREATE OR REPLACE FUNCTION saas_limite() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE limite integer; total bigint; plano record; BEGIN
 IF TG_TABLE_NAME='equipamentos' THEN
  IF NEW.excluido_em IS NOT NULL THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' THEN IF OLD.excluido_em IS NULL AND OLD.instituicao_id=NEW.instituicao_id THEN RETURN NEW; END IF; END IF;
 ELSE
  IF NOT NEW.ativo THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' THEN IF OLD.ativo AND OLD.instituicao_id=NEW.instituicao_id THEN RETURN NEW; END IF; END IF;
 END IF;
 PERFORM 1 FROM instituicoes WHERE id=NEW.instituicao_id FOR UPDATE;
 SELECT p.*,a.status,a.expira_em INTO plano FROM assinaturas a JOIN planos p ON p.codigo=a.plano_codigo WHERE a.instituicao_id=NEW.instituicao_id;
 IF TG_TABLE_NAME='usuarios' AND plano.codigo='pendente' AND NOT EXISTS(SELECT 1 FROM usuarios WHERE instituicao_id=NEW.instituicao_id AND ativo) THEN RETURN NEW; END IF;
 IF NOT FOUND OR plano.status NOT IN ('ativa','avaliacao') OR (plano.expira_em IS NOT NULL AND plano.expira_em<=now()) THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='SAAS_INATIVA'; END IF;
 IF TG_TABLE_NAME='equipamentos' THEN
  IF EXISTS(SELECT 1 FROM equipamentos WHERE id=NEW.id AND instituicao_id=NEW.instituicao_id AND excluido_em IS NULL) THEN RETURN NEW; END IF;
  limite:=plano.limite_equipamentos; SELECT count(*) INTO total FROM equipamentos WHERE instituicao_id=NEW.instituicao_id AND excluido_em IS NULL;
 ELSE
  limite:=plano.limite_usuarios; SELECT count(*) INTO total FROM usuarios WHERE instituicao_id=NEW.instituicao_id AND ativo;
 END IF;
 IF limite IS NOT NULL AND total>=limite THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='SAAS_LIMITE'; END IF; RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS saas_limite_equipamentos ON equipamentos;
CREATE TRIGGER saas_limite_equipamentos BEFORE INSERT OR UPDATE OF excluido_em,instituicao_id ON equipamentos FOR EACH ROW EXECUTE FUNCTION saas_limite();
DROP TRIGGER IF EXISTS saas_limite_usuarios ON usuarios;
CREATE TRIGGER saas_limite_usuarios BEFORE INSERT OR UPDATE OF ativo,instituicao_id ON usuarios FOR EACH ROW EXECUTE FUNCTION saas_limite();
COMMIT;
