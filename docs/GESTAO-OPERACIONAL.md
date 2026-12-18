# TechTag — gestão operacional (pré-publicação)

Esta entrega acrescenta funcionalidades à Web e ao aplicativo, sem central de chamados, sem alterar os planos existentes e sem gerar cobranças reais.

## Módulos

- **Manutenções:** preventiva/corretiva, equipamento vinculado, prazo, técnico, custo, serviço e resultado; concluir ou arquivar, com histórico de alterações.
- **Patrimônio:** aquisição, vida útil, residual, fornecedor, centro de custo e garantia. Uma ficha ativa por ativo próprio; cálculo linear estimado em centavos, não fiscal/contábil.
- **Licenças:** fabricante, quantidade contratada/usada, renovação e custo; valida o limite de vagas. Não armazenar chaves de software.
- **Termos:** emissão de termo de entrega/devolução com identificação do equipamento e responsável, condição e declaração. Aceite explícito somente pela conta ativa que coincidia com o e-mail do responsável no momento da emissão. Se não houver conta vinculada, imprimir e obter assinatura externa. É registro de aceite em conta TechTag, não uma assinatura digital certificada nem comprovação independente de identidade. Não altera automaticamente o responsável do equipamento. Termos emitidos não são editáveis; arquive os pendentes e emita outro se necessário.
- **Fornecedores:** cadastro de identificação, documento, contato e observações.
- **Aditivos:** vincula alterações, número, valor e novo prazo ao contrato (plano com contratos). O aditivo é registro separado, não muda o contrato principal automaticamente.
- **Conferência de inventário:** cadastro manual no app e na Web, importação de JSON pelo navegador, deduplicação por hostname entre conferências abertas. Revisão humana antes do cadastro oficial. O coletor Windows lê somente dados de hardware/sistema do computador local, sem senhas, arquivos pessoais, varredura nem envio automático.

## Utilização

Abra **Gestão operacional** no menu web ou no menu do app. Administradores podem criar, pesquisar, editar registros abertos permitidos, concluir e arquivar. Membros podem consultar e aceitar apenas seus próprios termos. O app exige conexão com a API para esses módulos. Exporte a página corrente em CSV na Web, imprima/salve PDF na Web ou compartilhe PDF no celular. O painel mostra manutenção aberta, licenças e garantias vencidas ou a vencer em 30 dias, termos pendentes, atrasos, custos registrados e ativos por localização.

## Coleta Windows

Em uma máquina gerenciada e autorizada, por política aprovada pela instituição, execute `tools/COLETAR-INVENTARIO.ps1` no PowerShell. Ele gera JSON em Documentos Públicos\TechTag-Inventario ou na pasta indicada por `-OutputDirectory`. A Web aceita até 100 registros por lote (o limite global da API é 1 MB). Uma organização pode distribuir o script por seu processo de administração de computadores, mantendo os arquivos em um local restrito. Não desative a política de segurança do Windows para executar o script. Os arquivos devem ser revisados e importados pelo administrador. O coletor não é um agente contínuo, não usa Active Directory de forma automática, e não instala nada nos dispositivos.

## API e banco

A migração `server/sql/migrations/006_operations.sql` é aditiva e executada no startup da API após as migrações existentes. Cria tabelas `operacoes` e `operacoes_auditoria`, índices por instituição, categoria/prazo, restrições de referências compostas por tenant, unicidade de ficha de patrimônio e hostname de conferência ativa, RLS sem acesso direto para clientes Supabase e trigger de auditoria.

| Método e rota | Uso |
|---|---|
| GET /api/operacoes/resumo | Indicadores (admin) |
| GET /api/operacoes/catalogo?tipo=...&q=... | Pesquisa até 100 referências (admin) |
| GET /api/operacoes?categoria=...&pagina=...&q=... | Página de até 50 registros; escopo por conta |
| POST /api/operacoes | Criar registro |
| PATCH /api/operacoes/:id | Editar registro aberto, exceto termo |
| POST /api/operacoes/:id/acao | Concluir, arquivar ou aceitar com confirmação |
| GET /api/operacoes/:id/auditoria | Últimas 100 alterações (admin) |
| POST /api/operacoes/inventario/importar | Importar até 100 conferências |

Não se altera o conteúdo das tabelas atuais na migração. As consultas usam JWT existente e assinatura ativa; o usuário não fornece instituição no corpo das mutações. As rotas não criam equipamentos em lote, portanto não contornam limites do plano. As novas categorias estão disponíveis em todos os planos ativos, exceto aditivos (contratos). Rever política comercial antes de divulgar.

## Validação e publicação

A branch separada deve passar nos testes da API, migração em PostgreSQL de teste, build web e verificações Expo/TypeScript antes do merge. Em ambiente local use os comandos já existentes, configure apenas banco e API de teste e valide admin/membro de duas instituições, aceites e datas. Não use credenciais de produção para testes. Não altere `.env` existentes.

1. Faça backup consistente do banco e teste restauração; teste a migração em um projeto Supabase separado.
2. Confira a saúde da API e todas as rotas novas. A migração precisa do papel proprietário das tabelas. Monitore os índices, o armazenamento da auditoria, tempos de resposta e o pool.
3. Publique **API antes** dos clientes. Render/eas podem estar configurados para deploy automático no merge da main; ajuste a ordem se necessário. Não teste a migração diretamente em produção.
4. Verifique web, Expo Go ou APK de teste, e os fluxos existentes (login, assinatura, contrato e sincronização). Só depois publique clientes. Não foram adicionadas dependências nativas.
5. Prossiga com integração comercial somente após aprovação/validação da conta Asaas de produção e dos webhooks em ambiente de teste.

## Fora desta entrega / próximos incrementos

- Descoberta contínua em rede, agente autenticado, integração AD/Entra e automação de importação.
- Customização dinâmica de campos e marcas, foto por ativo, edição em lote avançada, gestão de versões de documentos, delegação granular de perfis.
- Push/e-mail automático de vencimentos, biometria, 2FA, sincronização offline dos novos módulos, relatórios consolidados de todas as páginas.
- Asaas produção, recorrência, cancelamento automatizado, cupons, anual e analytics comercial avançado.
- Testes de carga representativos, política de retenção/auditoria, recuperação de desastre, hardening e revisão de privacidade/segurança pré-comercial.

Nenhuma central de chamados faz parte do escopo.
