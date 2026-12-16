-- Executar individualmente, fora de transação, após backup e revisão de EXPLAIN.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_equipamentos_ativos_data ON equipamentos (instituicao_id, criado_em DESC NULLS LAST) WHERE excluido_em IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_responsaveis_ativos_data ON responsaveis (instituicao_id, criado_em DESC NULLS LAST) WHERE excluido_em IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contratos_ativos_data ON contratos (instituicao_id, criado_em DESC NULLS LAST) WHERE excluido_em IS NULL;
