# TechTag — Cobranças mensais e aceites
## Ambientes
- `ASAAS_BILLING_MODE=legacy`: mantém exclusivamente o checkout avulso Sandbox anterior.
- `ASAAS_BILLING_MODE=sandbox`: recorrências mensais fictícias por Pix. Use `ASAAS_SANDBOX_ENABLED=true` e a chave Sandbox já cadastrada. Sem webhook, a conciliação ocorre pela API e pelo processo de fundo. Não use CPF/CNPJ real em testes.
- `ASAAS_BILLING_MODE=production`: cobrança real. Não habilite antes de concluir a homologação, aprovação da conta Asaas e revisão legal. A chave de produção, token próprio de webhook, autorização explícita, identificação do prestador, canal de suporte/privacidade e hash do documento aprovado são obrigatórios. O ambiente não reutiliza as credenciais ou tentativas de teste.

## Contratação
O administrador escolhe o plano, lê o documento apresentado, confirma o valor e aceita a geração de cobranças mensais. A API valida o plano, o preço e os limites, registra o texto exato aceito, reserva a contratação antes de chamar o Asaas e cria uma assinatura mensal Pix. Não há débito automático. O cliente paga a fatura hospedada no Asaas. O plano não é liberado por abrir a fatura nem por criar uma assinatura: somente após consulta autenticada de uma cobrança confirmada, com validação de cliente, assinatura, valor e vencimento. A renovação se refere ao período do vencimento da cobrança, não à data de processamento do webhook. Pagamentos atrasados de períodos já encerrados não liberam um novo mês.

O cancelamento explícito encerra a geração de futuras cobranças; não é um estorno. Uma cobrança já paga permanece registrada. Após encerramento, é possível escolher outro plano. O período pago é preservado, salvo escolha explícita de outro plano, disputa ou bloqueio. Casos ambíguos de conexão, duplicidades e estornos exigem revisão no painel do Asaas, sem criar cobranças adicionais automaticamente.

## Homologação antes de produção
1. Em banco exclusivo para teste, aplicar as migrations e rodar `npm test` na API e `npm run build` na Web.
2. Usar dados fictícios para contratar cada plano, validar a fatura, simular pagamento no Sandbox, verificar ativação, renovação de período, histórico, reenvio de webhook, cancelamento e tentativa simultânea. Testar falha de comunicação, valor divergente, estorno e isolamento entre instituições.
3. Em Asaas, configurar o webhook POST em `https://techtag-api.onrender.com/api/saas/webhook/asaas-recorrente` para eventos de cobrança (criação, confirmação, recebimento, vencimento, estorno e disputa). Usar token separado da chave API. O ambiente Sandbox anterior usa a rota `/api/saas/webhook/asaas`. A API verifica o evento consultando o provedor novamente.
4. Rever os termos, política de privacidade e demais documentos com profissional qualificado. O texto no módulo é uma minuta, não uma declaração de conformidade LGPD. Completar razão social/CNPJ e canal de suporte, retenção/eliminação de dados, direitos dos titulares, cancelamento e regras comerciais conforme o negócio. Não autorizar a produção antes de aprovação formal.
5. Inserir exclusivamente no Render, no serviço API, as variáveis abaixo (sem enviar chaves em conversas, logs ou GitHub):
   - `ASAAS_PRODUCTION_API_KEY`: chave de produção com permissões de clientes, assinaturas e cobranças;
   - `ASAAS_PRODUCTION_WEBHOOK_TOKEN`: token de produção próprio de pelo menos 32 caracteres;
   - `TECHTAG_LEGAL_PROVIDER`: identificação completa e revisada do prestador;
   - `TECHTAG_SUPPORT_EMAIL`: canal de atendimento e privacidade monitorado;
   - `TECHTAG_TERMS_APPROVED_HASH`: hash SHA-256 do documento completo efetivamente revisado, incluindo prestador e contato. Obter no endpoint autenticado `/api/saas/checkout/status` quando o modo de produção estiver selecionado mas desativado.
   - `ASAAS_BILLING_MODE=production` e, apenas após autorização, `ASAAS_PRODUCTION_ENABLED=true`.
6. Testar saúde do serviço, confirmar disponibilidade e validar uma contratação **autorizada** pelo cliente em produção antes de vendas em escala. O sistema não automatiza estornos nem conciliação contábil/fiscal.

Não altere o modo enquanto houver recorrências reais ativas; os pagamentos de teste antigos permanecem classificados como Sandbox. Os planos, limites e dados já existentes não são apagados pelo deploy. A cobrança é gerenciada na Web e o aplicativo móvel continua usando as permissões da mesma API; não precisa de novo APK para as alterações de backend.

## Documentação de referência
- https://docs.asaas.com/reference/criar-nova-assinatura
- https://docs.asaas.com/reference/listar-cobrancas-de-uma-assinatura
- https://docs.asaas.com/reference/remover-assinatura
- https://docs.asaas.com/docs/faq-de-webhooks
