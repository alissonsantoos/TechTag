# TechTag SaaS 0.5.0

Melhorias na interface de planos, indicadores de consumo, navegação e solicitação administrativa de mudança de plano. O cadastro novo mantém a escolha obrigatória; assinaturas existentes são preservadas. Solicitações não geram cobranças nem ativam planos automaticamente. O Super Admin visualiza o plano solicitado e pode editar a assinatura após verificar a contratação e os limites. A alteração de tipo de conta ocorre junto com a alteração administrativa; o cliente deve entrar novamente para atualizar os dados da sessão.

## Instalação
Copie os arquivos .env para as respectivas pastas. Use banco de testes e backup antes de iniciar: a migração 004 cria saas_solicitacoes. Em server execute npm ci e npm run dev; em web execute npm install e npm run dev. O Vite usa localhost:3333 por padrão em desenvolvimento. Configure VITE_API_URL explicitamente para outros ambientes.

## Testes manuais
- Cadastro novo, escolha Free, login e limites.
- Cadastro novo, plano pago com Sandbox habilitado, confirmação e bloqueio antes de pagar.
- Conta antiga, solicitação de alteração, tentativa duplicada e tentativa por membro.
- Super Admin: listar solicitações, alterar plano compatível com consumo e verificar encerramento da solicitação; testar acesso negado para administrador comum.
- Verificar tema escuro, resolução pequena e menu.

Checkout pago continua avulso em Sandbox, com confirmação manual. Não há recorrência, webhook ou cobrança automática para mudanças de plano. Não validado com PostgreSQL/Asaas reais nesta entrega.
