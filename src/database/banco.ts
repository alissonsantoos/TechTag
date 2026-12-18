import * as SQLite from 'expo-sqlite';

// Confere se as tabelas e colunas usadas pelo app existem de verdade.
async function validarBanco(conexao: SQLite.SQLiteDatabase) {
  const consultas = [
    'SELECT id, hostname, tipo_equipamento, patrimonio, marca, modelo, contrato_id, responsavel_id, numero_serie_desktop, responsavel, tipo, status, vencimento, monitores, localizacao, empresa_locadora, instituicao_id FROM equipamentos LIMIT 1;',
    'SELECT id, equipamento_id, hostname, tipo, titulo, descricao, autor, criado_em, instituicao_id FROM historico LIMIT 1;',
    'SELECT id, fornecedor, numero, data_inicio, data_vencimento, observacoes, tipo_contrato, instituicao_id FROM contratos LIMIT 1;',
    'SELECT id, nome, email, salt, senha_hash, instituicao_id, papel FROM usuarios LIMIT 1;',
    'SELECT id, nome, tipo, limite, codigo_convite FROM instituicoes LIMIT 1;',
    'SELECT email, salt, senha_hash, sessao FROM autenticacao_offline LIMIT 1;',
  ];
  for (const sql of consultas) await conexao.getAllAsync(sql);
}

// Abre o banco local e aplica migrações sem apagar os dados existentes.
let bancoEmPreparo: Promise<SQLite.SQLiteDatabase> | null = null;

export function abrirBancoUmaVez(): Promise<SQLite.SQLiteDatabase> {
  if (!bancoEmPreparo) {
    bancoEmPreparo = (async () => {
      const db = await SQLite.openDatabaseAsync('techtag.db');

      try {
        await db.execAsync(`
          PRAGMA foreign_keys = ON;
          CREATE TABLE IF NOT EXISTS cache_offline (
            chave TEXT PRIMARY KEY NOT NULL,
            valor TEXT NOT NULL,
            atualizado_em TEXT NOT NULL DEFAULT ''
          );
          CREATE TABLE IF NOT EXISTS fila_sincronizacao (
            id TEXT PRIMARY KEY NOT NULL,
            metodo TEXT NOT NULL,
            caminho TEXT NOT NULL,
            corpo TEXT NOT NULL,
            criado_em TEXT NOT NULL DEFAULT '',
            tentativas INTEGER NOT NULL DEFAULT 0,
            ultimo_erro TEXT DEFAULT ''
          );
          CREATE TABLE IF NOT EXISTS autenticacao_offline (
            email TEXT PRIMARY KEY NOT NULL COLLATE NOCASE,
            salt TEXT NOT NULL DEFAULT '',
            senha_hash TEXT NOT NULL DEFAULT '',
            sessao TEXT NOT NULL DEFAULT '',
            atualizado_em TEXT NOT NULL DEFAULT ''
          );
          CREATE TABLE IF NOT EXISTS instituicoes (
            id TEXT PRIMARY KEY NOT NULL,
            nome TEXT NOT NULL DEFAULT '',
            tipo TEXT NOT NULL DEFAULT 'individual',
            limite INTEGER NOT NULL DEFAULT 1,
            codigo_convite TEXT COLLATE NOCASE UNIQUE,
            criado_em TEXT NOT NULL DEFAULT ''
          );
          CREATE TABLE IF NOT EXISTS usuarios (
            id TEXT PRIMARY KEY NOT NULL,
            nome TEXT NOT NULL DEFAULT '',
            email TEXT NOT NULL COLLATE NOCASE UNIQUE,
            salt TEXT NOT NULL DEFAULT '',
            senha_hash TEXT NOT NULL DEFAULT '',
            criado_em TEXT NOT NULL DEFAULT '',
            instituicao_id TEXT,
            papel TEXT NOT NULL DEFAULT 'admin'
          );
          CREATE TABLE IF NOT EXISTS equipamentos (
            id TEXT PRIMARY KEY NOT NULL,
            hostname TEXT NOT NULL DEFAULT '',
            numero_serie_desktop TEXT NOT NULL DEFAULT '',
            responsavel TEXT NOT NULL DEFAULT '',
            tipo TEXT NOT NULL DEFAULT 'Proprio',
            vencimento TEXT NOT NULL DEFAULT '',
            localizacao TEXT NOT NULL DEFAULT '',
            empresa_locadora TEXT NOT NULL DEFAULT '',
            monitores TEXT NOT NULL DEFAULT '[]',
            instituicao_id TEXT,
            patrimonio TEXT DEFAULT '',
            marca TEXT DEFAULT '',
            modelo TEXT DEFAULT '',
            tipo_equipamento TEXT DEFAULT 'Desktop',
            serie TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'em_uso',
            contrato_id TEXT,
            responsavel_id TEXT,
            criado_em TEXT NOT NULL DEFAULT '',
            atualizado_em TEXT NOT NULL DEFAULT ''
          );
          CREATE TABLE IF NOT EXISTS historico (
            id TEXT PRIMARY KEY NOT NULL,
            equipamento_id TEXT NOT NULL DEFAULT '',
            hostname TEXT NOT NULL DEFAULT '',
            tipo TEXT NOT NULL DEFAULT '',
            titulo TEXT NOT NULL DEFAULT '',
            descricao TEXT NOT NULL DEFAULT '',
            autor TEXT NOT NULL DEFAULT '',
            criado_em TEXT NOT NULL DEFAULT '',
            instituicao_id TEXT
          );
          CREATE TABLE IF NOT EXISTS contratos (
            id TEXT PRIMARY KEY NOT NULL,
            tipo_contrato TEXT NOT NULL DEFAULT 'locacao',
            instituicao_id TEXT NOT NULL DEFAULT '',
            fornecedor TEXT NOT NULL DEFAULT '',
            numero TEXT NOT NULL DEFAULT '',
            data_inicio TEXT NOT NULL DEFAULT '',
            data_vencimento TEXT NOT NULL DEFAULT '',
            observacoes TEXT NOT NULL DEFAULT ''
          );
          CREATE TABLE IF NOT EXISTS responsaveis (
            id TEXT PRIMARY KEY NOT NULL,
            instituicao_id TEXT NOT NULL DEFAULT '',
            nome TEXT NOT NULL DEFAULT '',
            email TEXT NOT NULL DEFAULT '',
            telefone TEXT NOT NULL DEFAULT '',
            setor TEXT NOT NULL DEFAULT '',
            unidade TEXT NOT NULL DEFAULT ''
          );
        `);

        // Adiciona colunas ausentes em bancos de versões anteriores. Não remove nem recria tabelas.
        const colunasPorTabela: Record<string, Array<[string, string]>> = {
          cache_offline: [['chave', 'TEXT'], ['valor', "TEXT NOT NULL DEFAULT ''"], ['atualizado_em', "TEXT NOT NULL DEFAULT ''"]],
          fila_sincronizacao: [['instituicao_id', "TEXT NOT NULL DEFAULT ''"], ['metodo', "TEXT NOT NULL DEFAULT ''"], ['caminho', "TEXT NOT NULL DEFAULT ''"], ['corpo', "TEXT NOT NULL DEFAULT ''"], ['criado_em', "TEXT NOT NULL DEFAULT ''"], ['tentativas', 'INTEGER NOT NULL DEFAULT 0'], ['ultimo_erro', "TEXT DEFAULT ''"]],
          autenticacao_offline: [['salt', "TEXT NOT NULL DEFAULT ''"], ['senha_hash', "TEXT NOT NULL DEFAULT ''"], ['sessao', "TEXT NOT NULL DEFAULT ''"], ['atualizado_em', "TEXT NOT NULL DEFAULT ''"]],
          instituicoes: [['nome', "TEXT NOT NULL DEFAULT ''"], ['tipo', "TEXT NOT NULL DEFAULT 'individual'"], ['limite', 'INTEGER NOT NULL DEFAULT 1'], ['codigo_convite', 'TEXT'], ['criado_em', "TEXT NOT NULL DEFAULT ''"]],
          usuarios: [['nome', "TEXT NOT NULL DEFAULT ''"], ['email', "TEXT NOT NULL DEFAULT ''"], ['salt', "TEXT NOT NULL DEFAULT ''"], ['senha_hash', "TEXT NOT NULL DEFAULT ''"], ['criado_em', "TEXT NOT NULL DEFAULT ''"], ['instituicao_id', 'TEXT'], ['papel', "TEXT NOT NULL DEFAULT 'admin'"], ['recuperacao_salt', "TEXT NOT NULL DEFAULT ''"], ['recuperacao_hash', "TEXT NOT NULL DEFAULT ''"], ['recuperacao_expira', 'INTEGER NOT NULL DEFAULT 0'], ['recuperacao_tentativas', 'INTEGER NOT NULL DEFAULT 0']],
          equipamentos: [['hostname', "TEXT NOT NULL DEFAULT ''"], ['numero_serie_desktop', "TEXT NOT NULL DEFAULT ''"], ['responsavel', "TEXT NOT NULL DEFAULT ''"], ['tipo', "TEXT NOT NULL DEFAULT 'Proprio'"], ['vencimento', "TEXT NOT NULL DEFAULT ''"], ['localizacao', "TEXT NOT NULL DEFAULT ''"], ['empresa_locadora', "TEXT NOT NULL DEFAULT ''"], ['monitores', "TEXT NOT NULL DEFAULT '[]'"], ['instituicao_id', 'TEXT'], ['patrimonio', "TEXT DEFAULT ''"], ['marca', "TEXT DEFAULT ''"], ['modelo', "TEXT DEFAULT ''"], ['tipo_equipamento', "TEXT DEFAULT 'Desktop'"], ['serie', "TEXT DEFAULT ''"], ['status', "TEXT NOT NULL DEFAULT 'em_uso'"], ['contrato_id', 'TEXT'], ['responsavel_id', 'TEXT'], ['criado_em', "TEXT NOT NULL DEFAULT ''"], ['atualizado_em', "TEXT NOT NULL DEFAULT ''"]],
          historico: [['equipamento_id', "TEXT NOT NULL DEFAULT ''"], ['hostname', "TEXT NOT NULL DEFAULT ''"], ['tipo', "TEXT NOT NULL DEFAULT ''"], ['titulo', "TEXT NOT NULL DEFAULT ''"], ['descricao', "TEXT NOT NULL DEFAULT ''"], ['autor', "TEXT NOT NULL DEFAULT ''"], ['criado_em', "TEXT NOT NULL DEFAULT ''"], ['instituicao_id', 'TEXT']],
          contratos: [['tipo_contrato', "TEXT NOT NULL DEFAULT 'locacao'"], ['instituicao_id', "TEXT NOT NULL DEFAULT ''"], ['fornecedor', "TEXT NOT NULL DEFAULT ''"], ['numero', "TEXT NOT NULL DEFAULT ''"], ['data_inicio', "TEXT NOT NULL DEFAULT ''"], ['data_vencimento', "TEXT NOT NULL DEFAULT ''"], ['observacoes', "TEXT NOT NULL DEFAULT ''"]],
          responsaveis: [['instituicao_id', "TEXT NOT NULL DEFAULT ''"], ['nome', "TEXT NOT NULL DEFAULT ''"], ['email', "TEXT NOT NULL DEFAULT ''"], ['telefone', "TEXT NOT NULL DEFAULT ''"], ['setor', "TEXT NOT NULL DEFAULT ''"], ['unidade', "TEXT NOT NULL DEFAULT ''"]],
        };

        for (const [tabela, colunasEsperadas] of Object.entries(colunasPorTabela)) {
          const existentes = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${tabela});`);
          const nomesExistentes = new Set(existentes.map((coluna) => coluna.name));
          for (const [coluna, definicao] of colunasEsperadas) {
            if (!nomesExistentes.has(coluna)) {
              await db.execAsync(`ALTER TABLE ${tabela} ADD COLUMN ${coluna} ${definicao};`);
            }
          }
        }

        // Bancos de versões antigas tinham colunas extras com NOT NULL em historico (ex.: tipo_evento),
        // o que quebra os INSERTs atuais. Se houver colunas desconhecidas, a tabela é recriada preservando os dados.
        {
          const atuais = await db.getAllAsync<{ name: string }>('PRAGMA table_info(historico);');
          const nomes = atuais.map((c) => c.name);
          const esperadas = ['id', 'equipamento_id', 'hostname', 'tipo', 'titulo', 'descricao', 'autor', 'criado_em', 'instituicao_id'];
          if (nomes.some((n) => !esperadas.includes(n))) {
            const tipoOrigem = nomes.includes('tipo_evento') ? "COALESCE(NULLIF(tipo, ''), tipo_evento, '')" : "COALESCE(tipo, '')";
            const copia = (c: string) => (nomes.includes(c) ? `COALESCE(${c}, '')` : "''");
            await db.execAsync(`
              ALTER TABLE historico RENAME TO historico_antigo;
              CREATE TABLE historico (
                id TEXT PRIMARY KEY NOT NULL,
                equipamento_id TEXT NOT NULL DEFAULT '',
                hostname TEXT NOT NULL DEFAULT '',
                tipo TEXT NOT NULL DEFAULT '',
                titulo TEXT NOT NULL DEFAULT '',
                descricao TEXT NOT NULL DEFAULT '',
                autor TEXT NOT NULL DEFAULT '',
                criado_em TEXT NOT NULL DEFAULT '',
                instituicao_id TEXT
              );
              INSERT INTO historico (id, equipamento_id, hostname, tipo, titulo, descricao, autor, criado_em, instituicao_id)
                SELECT id, ${copia('equipamento_id')}, ${copia('hostname')}, ${tipoOrigem}, ${copia('titulo')}, ${copia('descricao')}, ${copia('autor')}, ${copia('criado_em')}, instituicao_id
                FROM historico_antigo;
              DROP TABLE historico_antigo;
            `);
          }
        }

        // Índices são criados somente depois de garantir as colunas necessárias.
        await db.execAsync(`
          CREATE INDEX IF NOT EXISTS idx_fila_instituicao ON fila_sincronizacao(instituicao_id);
          CREATE INDEX IF NOT EXISTS idx_equipamentos_instituicao ON equipamentos(instituicao_id);
          CREATE INDEX IF NOT EXISTS idx_historico_instituicao ON historico(instituicao_id);
          CREATE INDEX IF NOT EXISTS idx_usuarios_instituicao ON usuarios(instituicao_id);
          CREATE INDEX IF NOT EXISTS idx_contratos_instituicao ON contratos(instituicao_id);
          CREATE INDEX IF NOT EXISTS idx_responsaveis_instituicao ON responsaveis(instituicao_id);
        `);

        await validarBanco(db);
        return db;
      } catch (erro) {
        // Mantém o arquivo e os registros intactos se uma migração falhar.
        try { await db.closeAsync(); } catch { /* conexão já encerrada */ }
        throw erro;
      }
    })().catch((erro) => {
      bancoEmPreparo = null;
      throw erro;
    });
  }
  return bancoEmPreparo;
}

