# TechTag SaaS 0.2.0 — fundação comercial (prévia)

## Implantação em homologação
1. Faça backup do PostgreSQL e use uma cópia isolada para testar. Não execute o schema inicial novamente sobre produção.
2. Na pasta server, copie `.env.example` para `.env` e configure DATABASE_URL, JWT_SECRET e PG_SSL conforme o ambiente. O arquivo real foi excluído do pacote por segurança. Preserve o JWT_SECRET existente no Render.
3. Execute `npm ci` e `npm start`. A API executa a migração `sql/migrations/001_saas.sql` na inicialização; o usuário PostgreSQL deve ter permissão de DDL. Alternativamente execute o SQL no SQL Editor de homologação antes de iniciar. A migração é incremental e não apaga dados.
4. Na pasta web, copie `.env.example` para `.env` e defina VITE_API_URL para a API de homologação. Execute `npm install`, `npm run build`, `npm run dev`.
5. Mobile: mantenha a configuração atual, mas aponte EXPO_PUBLIC_API_URL para homologação ao testar. Nenhuma alteração de interface mobile nesta etapa.

## Regras
- Instituições existentes recebem plano Legado sem prazo, preservando os limites originais de equipe. Novas contas recebem avaliação de 30 dias (Individual ou Professional conforme o tipo). Não há cobrança automática.
- Planos públicos: Free 20/1, Individual 150/1, Professional 500/4, Enterprise 3000/15 (equipamentos/usuários). Valores mensais em centavos: 0, 2990, 7990, 19990.
- API GET /api/saas/planos e GET /api/saas/assinatura (autenticada). A interface Web mostra assinatura e consumo na visão geral.
- Limites de criação/restauração de ativos e entrada de usuários são verificados por triggers PostgreSQL. Assinaturas inativas restringem escritas de inventário na API; consultas permanecem disponíveis. Saída de equipe permanece permitida. Recursos de contratos/documentos têm restrições de escrita; leitura de dados existentes é preservada.
- Nesta prévia não há checkout, troca de plano pelo cliente, Super Admin, cobrança anual, controle de exportação local, gestão de unidades ou interface de assinatura mobile. Não comercializar antes dos testes de integração e segurança.
- Configuração de documentos: bucket privado contratos, SUPABASE_URL, SUPABASE_SECRET_KEY e SUPABASE_STORAGE_BUCKET no Render. A configuração foi adicionada ao blueprint, mas o envio real não foi testado.

## Testes
`node --test server/test/saas.test.js` verifica regras de vigência. Testar em PostgreSQL real: migração duas vezes; login legado; criação de conta nova; limite de ativos com requisições simultâneas; restauração no limite; convite em equipe cheia; vencimento; isolamento de duas instituições; sincronização offline; upload e download PDF; recuperação de senha. Testar também build Web e Mobile. Não foram executados testes com banco real nesta entrega.

## Próxima fase
Painel Super Admin com autenticação separada, gestão de planos e assinaturas, auditoria e posterior integração Asaas. Revisar política de exportação e recursos locais offline antes de cobrar. Não expor chaves de serviço no frontend.
