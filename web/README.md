# TechTag Web

Execute `npm install` e `npm run dev` nesta pasta. Use a mesma conta do aplicativo. A API padrão é https://techtag-api.onrender.com (opcionalmente configure VITE_API_URL em .env.local).

CRUD de equipamentos, responsáveis e contratos; histórico permite registrar ocorrências, mas não editar/excluir. Exclusões e alterações de contratos respeitam as permissões do servidor. Equipe permanece em consulta. Atualização a cada 30 segundos com aba visível, ao voltar à janela e após alterações. Mobile precisa sincronizar sua fila e atualizar suas listas. Não há sincronização em tempo real por push nem edição offline web.

Teste com registros fictícios: login, criação/edição/exclusão de equipamento próprio com patrimônio, equipamento locado com contrato, responsável, contrato, ocorrência, permissões de membro, atualização cruzada mobile/web, datas e tema escuro. Execute npm run build antes de publicar. Não foram executados testes contra o banco de produção.
