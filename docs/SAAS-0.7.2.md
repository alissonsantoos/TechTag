# 0.7.2 — manutenção e validação
- Novo INICIAR-WEB-E-API.cmd, alternativa ao PowerShell, sem alterar políticas. Use apenas se autorizado pela organização. Copie os .env privados anteriores; o script não sobrescreve web/.env existente.
- Validação isolada de pagamentos e testes unitários para status, valor, referência e identificador.
- Execute `npm.cmd test` em server.
- Sem migração de banco nesta versão. Recorrência, estorno, inadimplência e licença offline segura permanecem pendentes. Sandbox somente.
- Testes unitários executados em Linux; inicializador Windows, compilação Web, APK e integração externa não validados.
