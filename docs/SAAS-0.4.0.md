# TechTag 0.4.0 — contratação (prévia de desenvolvimento)

Novas instituições recebem plano interno pendente, não público. O primeiro usuário pode ser criado, mas as rotas operacionais exigem assinatura ativa. A Web direciona para escolha de plano após cadastro/login. Free é ativado imediatamente. Planos pagos usam uma cobrança avulsa Asaas Sandbox, com CPF/CNPJ de teste e confirmação consultada pelo servidor. O cliente precisa clicar em Verificar pagamento; não há webhook, renovação automática, cancelamento de cobrança ou recorrência nesta versão. Não usar em produção.

Contas existentes, inclusive avaliações anteriores, são preservadas. A contratação atual é apenas para novas contas pendentes. A escolha determina o tipo de instituição e o limite de usuários. O aplicativo Mobile ainda não tem checkout e deve usar a Web para contratação; cache offline antigo não é revogado remotamente.

## Teste local
1. Use um banco PostgreSQL/Supabase de testes separado e faça backup. Não execute esta versão no banco de produção.
2. Copie os .env para as respectivas pastas. Em server/.env configure DATABASE_URL, JWT_SECRET e PG_SSL. Para testar pagamentos fictícios, ASAAS_SANDBOX_ENABLED=true e ASAAS_API_KEY com chave Sandbox. Sem essas variáveis, Free funciona, mas pagamento não é criado.
3. Em server: npm ci e npm run dev. Em web: npm install, configure VITE_API_URL=http://localhost:3333 em web/.env e npm run dev.
4. Crie uma conta inédita, escolha Free e confira acesso. Crie outra para testar cobrança fictícia, confirme pelo Sandbox e clique em Verificar pagamento. Teste acesso direto às rotas antes e depois da ativação.
5. Em caso de falha ambígua na criação de cobrança, a reserva é mantida para evitar duplicação. O operador deve reconciliar a referência no Asaas e no banco de testes; não há interface de reconciliação ainda.

Pendências: confirmação de e-mail no cadastro, checkout mobile, webhook autenticado, recorrência, reconciliação, upgrades/downgrades, cancelamento, gestão financeira e testes de integração. A confirmação de cobrança avulsa concede 30 dias de acesso de teste, não uma assinatura recorrente real. Não habilitar Sandbox em banco de produção.
