BEGIN;
INSERT INTO planos VALUES ('pendente','Escolha seu plano',0,1,1,false,false,false,false) ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION saas_nova_instituicao() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 INSERT INTO assinaturas(instituicao_id,plano_codigo,status) VALUES(NEW.id,'pendente','suspensa'); RETURN NEW;
END $$;
CREATE TABLE IF NOT EXISTS saas_checkout (instituicao_id uuid PRIMARY KEY REFERENCES instituicoes(id), plano_codigo text NOT NULL REFERENCES planos(codigo), referencia uuid NOT NULL UNIQUE, pagamento_id text UNIQUE, url text, criado_em timestamptz NOT NULL DEFAULT now());
ALTER TABLE saas_checkout ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON saas_checkout FROM PUBLIC;
COMMIT;
