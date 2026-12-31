CREATE TABLE IF NOT EXISTS rede_convites (
 id uuid PRIMARY KEY, instituicao_id uuid NOT NULL REFERENCES instituicoes(id) ON DELETE CASCADE,
 hash text NOT NULL UNIQUE, tipo text NOT NULL CHECK(tipo IN ('agent','directory')),
 nome text NOT NULL, usos int NOT NULL DEFAULT 0, max_usos int NOT NULL CHECK(max_usos BETWEEN 1 AND 100),
 criado_em timestamptz NOT NULL DEFAULT now(), expira_em timestamptz NOT NULL, revogado_em timestamptz,
 UNIQUE(id,instituicao_id)
);
CREATE TABLE IF NOT EXISTS rede_clientes (
 id uuid PRIMARY KEY, instituicao_id uuid NOT NULL REFERENCES instituicoes(id) ON DELETE CASCADE,
 convite_id uuid NOT NULL, instalacao_id uuid NOT NULL, hash text NOT NULL UNIQUE,
 tipo text NOT NULL CHECK(tipo IN ('agent','directory')), nome text NOT NULL,
 criado_em timestamptz NOT NULL DEFAULT now(), visto_em timestamptz, revogado_em timestamptz,
 UNIQUE(instituicao_id,instalacao_id), UNIQUE(id,instituicao_id),
 FOREIGN KEY(convite_id,instituicao_id) REFERENCES rede_convites(id,instituicao_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS rede_dispositivos (
 id uuid PRIMARY KEY, instituicao_id uuid NOT NULL REFERENCES instituicoes(id) ON DELETE CASCADE,
 hostname text NOT NULL, dominio text NOT NULL, agente_id uuid, ad_guid uuid, equipamento_id uuid,
 dados jsonb NOT NULL DEFAULT '{}'::jsonb, dados_ad jsonb NOT NULL DEFAULT '{}'::jsonb,
 visto_agente_em timestamptz, visto_ad_em timestamptz, motivo text,
 UNIQUE(instituicao_id,dominio,hostname), UNIQUE(agente_id),
 UNIQUE(instituicao_id,ad_guid), UNIQUE(instituicao_id,equipamento_id),
 FOREIGN KEY(agente_id,instituicao_id) REFERENCES rede_clientes(id,instituicao_id) ON DELETE SET NULL (agente_id),
 FOREIGN KEY(equipamento_id,instituicao_id) REFERENCES equipamentos(id,instituicao_id) ON DELETE SET NULL (equipamento_id)
);
CREATE INDEX IF NOT EXISTS rede_convites_tenant ON rede_convites(instituicao_id,criado_em DESC);
CREATE INDEX IF NOT EXISTS rede_clientes_tenant ON rede_clientes(instituicao_id,criado_em DESC);
ALTER TABLE rede_convites ENABLE ROW LEVEL SECURITY;
ALTER TABLE rede_clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE rede_dispositivos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON rede_convites,rede_clientes,rede_dispositivos FROM PUBLIC;
