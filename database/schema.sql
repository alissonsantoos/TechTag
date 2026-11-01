-- TechTag — esquema canônico SQLite conforme Fase 1.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS instituicoes (
  id TEXT PRIMARY KEY NOT NULL,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('individual', 'profissional')),
  limite INTEGER NOT NULL DEFAULT 1,
  codigo_convite TEXT COLLATE NOCASE UNIQUE,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS usuarios (
  id TEXT PRIMARY KEY NOT NULL,
  instituicao_id TEXT,
  papel TEXT NOT NULL DEFAULT 'admin' CHECK (papel IN ('admin', 'membro')),
  nome TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  salt TEXT NOT NULL,
  senha_hash TEXT NOT NULL,
  criado_em TEXT NOT NULL,
  FOREIGN KEY (instituicao_id) REFERENCES instituicoes(id)
);

CREATE TABLE IF NOT EXISTS contratos (
  id TEXT PRIMARY KEY NOT NULL,
  instituicao_id TEXT NOT NULL,
  fornecedor TEXT NOT NULL,
  numero TEXT NOT NULL,
  data_inicio TEXT NOT NULL,
  data_vencimento TEXT NOT NULL,
  observacoes TEXT NOT NULL DEFAULT '',
  UNIQUE (instituicao_id, numero),
  FOREIGN KEY (instituicao_id) REFERENCES instituicoes(id)
);

CREATE TABLE IF NOT EXISTS responsaveis (
  id TEXT PRIMARY KEY NOT NULL,
  instituicao_id TEXT NOT NULL,
  nome TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  telefone TEXT NOT NULL DEFAULT '',
  setor TEXT NOT NULL DEFAULT '',
  unidade TEXT NOT NULL DEFAULT '',
  FOREIGN KEY (instituicao_id) REFERENCES instituicoes(id)
);

CREATE TABLE IF NOT EXISTS equipamentos (
  id TEXT PRIMARY KEY NOT NULL,
  instituicao_id TEXT NOT NULL,
  contrato_id TEXT,
  responsavel_id TEXT,
  hostname TEXT NOT NULL,
  patrimonio TEXT NOT NULL DEFAULT '',
  marca TEXT NOT NULL DEFAULT '',
  modelo TEXT NOT NULL DEFAULT '',
  serie TEXT NOT NULL DEFAULT '',
  tipo TEXT NOT NULL CHECK (tipo IN ('Proprio', 'Locado')),
  status TEXT NOT NULL DEFAULT 'em_uso' CHECK (status IN ('em_uso', 'estoque', 'manutencao')),
  numero_serie_desktop TEXT NOT NULL,
  responsavel TEXT NOT NULL DEFAULT '',
  vencimento TEXT NOT NULL DEFAULT '',
  monitores TEXT NOT NULL DEFAULT '[]',
  UNIQUE (instituicao_id, hostname),
  FOREIGN KEY (instituicao_id) REFERENCES instituicoes(id),
  FOREIGN KEY (contrato_id) REFERENCES contratos(id),
  FOREIGN KEY (responsavel_id) REFERENCES responsaveis(id)
);

CREATE TABLE IF NOT EXISTS historico (
  id TEXT PRIMARY KEY NOT NULL,
  instituicao_id TEXT NOT NULL,
  equipamento_id TEXT NOT NULL,
  hostname TEXT NOT NULL,
  tipo TEXT NOT NULL,
  titulo TEXT NOT NULL,
  descricao TEXT NOT NULL DEFAULT '',
  autor TEXT NOT NULL,
  criado_em TEXT NOT NULL,
  FOREIGN KEY (instituicao_id) REFERENCES instituicoes(id),
  FOREIGN KEY (equipamento_id) REFERENCES equipamentos(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_usuarios_instituicao ON usuarios(instituicao_id);
CREATE INDEX IF NOT EXISTS idx_equipamentos_instituicao ON equipamentos(instituicao_id);
CREATE INDEX IF NOT EXISTS idx_historico_instituicao ON historico(instituicao_id);
CREATE INDEX IF NOT EXISTS idx_contratos_vencimento ON contratos(instituicao_id, data_vencimento);
