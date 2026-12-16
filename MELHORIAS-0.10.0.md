# TechTag 0.10.0 — Relatórios Web
- Inventário, contratos, responsáveis, histórico e documentos; filtros específicos e seleção de colunas.
- Prévia paginada (25 registros); exportação integral filtrada em CSV e XLSX, impressão/PDF pelo navegador.
- Excel com resumo, instituição, autor, data e filtros. CSV com proteção contra fórmulas.
- Documentos: endpoint de metadados em lote, restrito à instituição, plano e administrador empresarial; sem acesso aos PDFs.
- Contratos: situação de vencimento e quantidade de equipamentos vinculados.
- Corrigido bloqueio de relatórios básicos quando o plano não inclui contratos.
- Sem migração adicional. Mobile preservado. Paginação apenas visual; consultas ainda carregam todos os registros.
- Validação: sintaxe JS e transpile TSX; build completo, integração real e testes de carga não executados.
