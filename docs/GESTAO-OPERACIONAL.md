# Gestão operacional reorganizada

A Visão geral web exibe somente a síntese de ativos. A assinatura tem uma área própria. A lista completa de ativos não é repetida na visão geral e os indicadores operacionais aparecem apenas na entrada da Gestão operacional.

- Ativos e patrimônio: equipamentos e etiquetas QR, patrimônio/garantia e conferência de inventário.
- Contratos e documentos: cadastro central de contratos, anexos existentes e aditivos.
- Manutenção e software: manutenções e licenças.
- Pessoas e fornecedores: responsáveis, termos, fornecedores e histórico.

Os tipos de contrato estão disponíveis no cadastro, filtro e relatório: locação, prestação de serviços, manutenção, licenciamento, comodato, compra e fornecimento, suporte técnico e outros. Registros anteriores recebem o tipo locação; os IDs, arquivos e vínculos são preservados. Equipamentos locados só podem ser vinculados a contratos de locação. A assinatura e as permissões do plano continuam sendo verificadas pela API; documentos privados continuam no storage existente.

A migração PostgreSQL 007 é aditiva e idempotente, executada na inicialização da API. O app local adiciona a coluna ao SQLite sem recriação de tabelas. Não são necessárias novas chaves, dependências nativas ou variáveis de ambiente.

## Conferência pós-publicação
1. Entrar como administrador e abrir cada área a partir de Gestão operacional, retornar à visão geral e verificar que os cartões não se repetem.
2. Em Contratos, conferir cadastros antigos, criar um contrato de prestação de serviços, filtrar por tipo e verificar documentos/aditivos.
3. No cadastro de equipamento locado, conferir que apenas locações aparecem; tentar alterar o tipo de um contrato vinculado deve retornar mensagem explicativa.
4. Conferir as permissões de membro e as restrições de plano.
5. Após atualização OTA Android, repetir o acesso pela gestão operacional e o filtro de contratos. Testar em tela pequena e tema escuro.

## Conferência vinculada ao cadastro (Web)

Gestão operacional > Conferência de inventário abre a lista oficial de equipamentos não excluídos da instituição, próprios ou locados (sem necessidade de número de patrimônio para os locados). Os dados são lidos do cadastro; a conferência não cria nem altera equipamentos.

O administrador seleciona um ativo, informa Conferido, Divergência ou Não localizado e, para as últimas duas opções, descreve o motivo. A confirmação grava um registro concluído em operacoes, vinculado ao UUID do equipamento, com um retrato dos dados do cadastro e o resultado. A última conferência aparece na lista mesmo quando o hostname é alterado. Novas conferências preservam o histórico anterior. Os registros de importação anteriores continuam no Histórico de conferências; não são considerados confirmações dos ativos oficiais automaticamente. Não há alterações no aplicativo mobile, nem migração ou novas tabelas de banco.

As rotas `GET /api/operacoes/inventario/cadastro` e `POST /api/operacoes/inventario/conferir` exigem administrador da instituição e assinatura ativa. A confirmação é idempotente por identificador de registro e valida o vínculo no servidor.

## Importação e relatórios do inventário Web

Na seção Equipamentos cadastrados do inventário, selecione Importar equipamentos (Excel, CSV ou JSON do coletor). O mesmo importador está disponível no cadastro de Equipamentos. O processamento usa a rota existente `POST /api/equipamentos/importacao?modo=inventario`, com lotes de até 100 registros e máximo de 3.000 no arquivo/lote. A API valida o plano, a instituição e os requisitos de cadastro, e identifica registros existentes pelo hostname, patrimônio ou série normalizados. Equipamentos existentes não são atualizados, registros na lixeira não são recriados e identificadores conflitantes exigem revisão. Ao faltar propriedade, categoria, patrimônio próprio ou contrato de locação válido, complete os dados e tente novamente. Não há criação automática de contratos. A situação inicial padrão da importação é Em uso, editável antes de processar. A importação cria somente os registros permitidos e não equivale a uma conferência física. Exporte o resultado da importação em CSV.

O relatório do inventário exporta todos os registros filtrados (não somente a página visível) para Excel com abas Resumo e Inventário, CSV ou impressão/PDF pelo navegador. Inclui situação, propriedade, identificadores, localização, responsável e última conferência. O histórico anterior permanece disponível separadamente. Não há alteração no Mobile.
