# TechTag 0.9.0
- Web: indicadores de vencimento clicáveis e central de documentos com anexos PDF categorizados, busca, download e remoção.
- API: nova tabela anexos_contratuais criada na inicialização; documento principal preservado. Rotas protegidas pelas permissões existentes de administrador empresarial e plano.
- Requer bucket privado e variáveis SUPABASE_URL, SUPABASE_SECRET_KEY e SUPABASE_STORAGE_BUCKET existentes. Não exponha chaves na Web.
- Faça backup antes de iniciar. Teste upload, download, exclusão, acesso entre instituições e plano sem documentos em ambiente de teste. Mobile permanece compatível com API anterior, sem interface de anexos adicionais.
- Limite de 10 MB por PDF; quotas totais, antivírus, auditoria e limpeza de objetos órfãos ainda pendentes.
- Validação realizada: sintaxe Node e integridade ZIP; não houve teste com banco real ou compilação Web.
