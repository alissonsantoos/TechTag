# Alterações desta versão — TechTag offline

- SQLite é inicializado mesmo no modo API central para persistir cache e fila offline.
- Criadas tabelas locais `cache_offline`, `fila_sincronizacao` e `autenticacao_offline`.
- Após login online, o app salva verificador de senha com salt e a sessão necessária para permitir login offline no mesmo dispositivo.
- Inventário e histórico carregados do PostgreSQL ficam em cache local.
- Cadastro/edição/exclusão de equipamentos e criação de eventos de histórico entram na fila persistente quando a API não está acessível.
- Fila com reenvio sequencial e tentativas registradas; sincronização automática a cada 12 segundos enquanto o app está aberto e ação manual na tela inicial.
- A API aceita IDs UUID fornecidos pelo cliente nas criações para evitar duplicatas ao repetir uma operação.
- Depois de zerar a fila, o app tenta atualizar o inventário e o histórico com os dados centrais.
- Mantidos os requisitos de React Native, navegação multi-tela, interface mobile, persistência, cadastro/login, CRUD de equipamentos, validação e tratamento de erros.

Limites e roteiro de teste: consulte `docs/MODO-OFFLINE-TESTE.md`.
