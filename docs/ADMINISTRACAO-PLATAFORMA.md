# Administração do TechTag

A conta proprietária é a única cujo UUID ativo em usuarios corresponde a SUPER_ADMIN_USER_ID, configurado exclusivamente no backend Render. O campo papel continua sendo uma permissão da instituição, não um privilégio global. Não publique o UUID como variável VITE ou EXPO_PUBLIC. A Web e o aplicativo consultam /api/platform/access; a central administrativa dispensa plano e não usa dados offline para autorização.

## Gestão
- Usuários: busca global paginada, filtros, edição de nome/e-mail/permissão local, bloqueio, reativação e arquivamento. Restaurar mantém o usuário bloqueado até reativação explícita. A conta proprietária é protegida. Não são expostas senhas ou hashes.
- Assinaturas: por instituição, com consumo, plano, situação e vencimento. Alteração manual não realiza cobrança, estorno ou cancelamento no Asaas. Recorrências ou cobranças abertas exigem resolução no fluxo financeiro antes de alterações manuais.
- Cobranças e aceites: ambientes de teste e produção separados, histórico de recorrências, documentos aceitos e registros financeiros.
- Auditoria: últimas 100 alterações, preservadas em platform_usuario_auditoria e saas_auditoria.

## Publicação
A migração 010_platform_management é aditiva e executada pelo backend. Nenhuma conta será alterada pela migração. Cada ação administrativa passa por autenticação e autorização no servidor. A sessão já existente continua limitada a 30 minutos. No aplicativo, recursos administrativos dependem de conexão e atualização compatível do bundle; o cliente antigo pode acessar o painel pelo navegador.
## Central administrativa (Web)

A navegação usa o mesmo menu azul, tema claro/escuro e menu recolhível da área de clientes. A visão geral consulta indicadores agregados da API; usuários têm pesquisa e paginação, instituições podem ser renomeadas, assinaturas podem ser ajustadas apenas sem cobrança aberta e dentro dos limites. O financeiro distingue Sandbox e produção e permite verificar ou cancelar a renovação selecionada quando o ambiente da integração corresponde. Nenhuma ação administrativa cria cobrança ou estorna pagamento; a conciliação valida o provedor. Aceites podem ser consultados e baixados sem edição. Auditoria é somente leitura. A conta proprietária permanece protegida contra bloqueio, arquivamento e mudança de papel. O perfil é editado pela própria sessão. Os históricos financeiros exibem até os 300 registros recentes por categoria. A sessão de 30 minutos continua válida.

## Painel financeiro de assinaturas
- Super Admin → Painel financeiro: ambientes Produção e Sandbox separados, filtro do mês de confirmação, gráfico de seis meses, valores recebidos e saldos em aberto/vencidos (todos os períodos), instituições e extrato paginados; exportação CSV da página filtrada.
- Recebido = valor bruto confirmado no TechTag que permanece RECEIVED/CONFIRMED. Não é saldo bancário, valor líquido ou previsão. Registros do checkout anterior pertencem ao Sandbox. Cobranças sem vencimento autenticado são apresentadas em revisão, nunca como atraso presumido.
- A migração 011 registra observações de cobranças validadas pelo provedor; não altera o histórico confirmado. O painel sinaliza conciliação ausente ou desatualizada. Cobranças antigas aparecem após a próxima conciliação bem-sucedida; não há consulta global ao Asaas disparada a cada acesso ao painel.
- O bloqueio automático já é aplicado no servidor a cada requisição aos módulos protegidos quando a assinatura vence. Login e cobrança permanecem disponíveis, e a confirmação válida da renovação estende a validade. Free/Legado não são inadimplentes por não pagar; suspensão administrativa é distinta. A API não apaga dados nem desativa usuários por falta de pagamento. O app offline pode ter dados locais já sincronizados.
- Verificar Asaas usa o fluxo de conciliação já existente, com identificação exata da recorrência, autorização do proprietário e ambiente correspondente. Nenhuma operação automática cria cobranças adicionais ou cancela renovação. 
