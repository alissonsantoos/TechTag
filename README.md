# TechTag — Inventário e Gestão de Ativos de TI com QR Code

Aplicativo mobile desenvolvido em React Native + Expo + TypeScript para inventário de ativos de TI por QR Code. Inclui modo local de desenvolvimento e modo de API central para autenticação e dados compartilhados por instituição.

## Funcionalidades implementadas

- Cadastro de conta e login local com validação de e-mail, senha mínima de 8 caracteres, salt e hash SHA-256.
- Persistência local com SQLite para cache offline, credenciais offline com hash local e fila persistente de sincronização. Com `EXPO_PUBLIC_API_URL`, PostgreSQL é o banco central e o app mantém cópias locais do inventário/histórico para consulta e CRUD essencial offline.
- CRUD de equipamentos: cadastrar, consultar, editar e excluir computadores; hostname, série, responsável, propriedade, vencimento e números de série dos monitores.
- Validação de campos, formato de data `DD/MM/AAAA` e hostname duplicado.
- Geração de QR Code para cada equipamento e leitura pela câmera; a etiqueta guarda um identificador interno, sem expor os dados pessoais do responsável.
- Busca por hostname, número de série ou responsável.
- Dashboard com totais de equipamentos próprios/locados e resumo de contratos vencidos ou próximos do vencimento (30 dias).
- Tela de contratos derivados dos equipamentos locados, com status Vigente, Atenção ou Vencido.
- Consulta de responsáveis e equipamentos associados.
- Histórico automático de cadastro/atualização e registro manual de manutenção/ocorrência.
- Tratamento de erros com mensagens para o usuário.

## Tecnologias

- React Native + Expo SDK 58 + TypeScript
- Expo Router
- SQLite (`expo-sqlite`) para modo local; API REST (Node.js/Express) + PostgreSQL para modo central
- `expo-camera` para leitura do QR Code
- `react-native-qrcode-svg` + `react-native-svg` para geração de QR Code
- `expo-crypto` para salt/hash de senha

## Banco de dados

- `usuarios`: id, nome, e-mail, salt, hash da senha e data de criação.
- `equipamentos`: id, hostname, série do desktop, responsável, tipo de propriedade, vencimento e lista de monitores em JSON.
- `historico`: id do evento, equipamento, tipo, título, descrição, autor e data/hora.

O aplicativo utiliza SQLite como armazenamento local/offline e API + PostgreSQL como fonte central quando `EXPO_PUBLIC_API_URL` está configurada. O modo offline exige que o usuário tenha feito login online ao menos uma vez e que os dados tenham sido carregados no dispositivo. No modo central, os dados de equipamentos e histórico são compartilhados dentro da instituição conforme as permissões do usuário.

## Como executar

Requisitos: Node.js LTS e versão do Expo Go compatível com SDK 58; confira também as instruções atuais do Expo para seu dispositivo.

```bash
npm install
npx expo start
```

Escaneie o QR apresentado no terminal com o Expo Go. Para Android Emulator, use `a` no terminal. Na primeira leitura de QR Code, permita o acesso à câmera.

## Roteiro de demonstração

1. Criar uma conta e entrar.
2. Cadastrar um equipamento próprio e outro locado, preenchendo o vencimento no formato `DD/MM/AAAA`.
3. Abrir o inventário, buscar um equipamento e visualizar o QR Code.
4. Abrir os detalhes e mostrar a etiqueta QR e as informações do equipamento.
5. Abrir o leitor e apontar para uma etiqueta gerada pelo próprio app.
6. Registrar uma manutenção/ocorrência e consultar o histórico.
7. Mostrar os contratos e o status de vencimento, além da lista de responsáveis.
8. No modo local, encerrar e abrir o app para demonstrar persistência SQLite; no modo central, testar o mesmo usuário em outro dispositivo para validar os dados compartilhados.

## Observações

- A câmera/QR Code deve ser testada em um dispositivo físico ou emulador com câmera configurada.
- No modo SQLite local, a autenticação antiga usa SHA-256 com salt. No modo central, o backend usa bcrypt e JWT. Para produção, ainda são necessárias revisão de segurança, HTTPS, recuperação/verificação de conta e testes.
- O modo central já cobre autenticação, equipamentos, histórico, perfil, gestão básica de equipe e relatórios. A interface desktop, assinatura comercial e telas completas de CRUD de contratos/responsáveis permanecem nas próximas etapas.


## SDK 58

Este projeto está configurado para Expo SDK 58, React Native 0.88 e React 19.3. Após instalar as dependências, execute `npx expo install --fix` e `npx expo-doctor` para validar o ambiente local.

## Interface alinhada ao protótipo da Fase 1

A interface foi reorganizada para seguir o mockup azul e branco do PDF de planejamento:

- Cabeçalho azul com título da tela;
- Dashboard com cartões de resumo em grade e lista de vencimentos próximos;
- Lista de equipamentos com busca e filtros Todos, Próprios e Locados;
- Barra de navegação inferior com Início, Equipamentos, leitor QR central, Contratos e Mais;
- Detalhes do equipamento com etiquetas de situação e abas visuais Informações, Contrato e Histórico;
- Componentes com fundo branco, bordas azul-claras e status coloridos para vencimentos.

## Dependência para QR Code

Foi incluído o pacote `buffer` para atender à dependência importada pelo `react-native-svg` no SDK 58. Após extrair o projeto, execute `npm install` e depois `npx expo start -c`.

> Observação: o layout segue os protótipos do documento. No modo central, a equipe compartilha equipamentos e histórico pela API; as telas de contratos e responsáveis ainda são simplificadas.

## Leitor de QR Code e melhorias de usabilidade

- O leitor usa `expo-camera` com leitura limitada a códigos QR.
- As etiquetas geradas pelo aplicativo usam o formato `TECHTAG:<id-do-equipamento>`, e o leitor também aceita hostname para facilitar testes.
- Após uma leitura, a câmera deixa de processar novos códigos, evitando abertura repetida da mesma tela.
- Códigos desconhecidos exibem uma mensagem contextual e uma ação clara para tentar novamente, em vez de alertas repetitivos.
- A tela explica a permissão da câmera, fornece dicas de enquadramento e oferece busca manual como alternativa.
- Foram aplicadas heurísticas de usabilidade: visibilidade do estado do sistema, prevenção de erros, recuperação explícita, reconhecimento em vez de memorização, consistência visual e rótulos acessíveis.

Para testar a leitura, cadastre um equipamento, abra seus detalhes para exibir o QR Code e leia essa etiqueta com outro aparelho. A câmera precisa de permissão e o recurso deve ser testado em dispositivo físico; a disponibilidade pode variar conforme a plataforma e a versão do Expo Go.


## Melhorias de perfil, navegação e etiquetas

- O menu hambúrguer abre uma gaveta lateral com atalhos para Início, Equipamentos, Leitor QR, Contratos, Histórico, Responsáveis, Perfil e Sair.
- A tela Meu perfil permite editar nome e e-mail e apresenta um resumo do inventário local.
- Em Detalhes do equipamento, use **Exportar etiqueta para impressão (PDF)** para gerar uma etiqueta de aproximadamente 90 × 55 mm com QR Code, hostname, número de série, responsável, tipo e ID. O sistema abre o compartilhamento do aparelho para salvar ou enviar o PDF para impressão.
- O QR Code da etiqueta contém `TECHTAG:<id>` para que o leitor do aplicativo identifique o ativo.

### Dependências novas

O projeto usa `expo-print` para gerar o PDF e `expo-sharing` para compartilhar/salvar o arquivo. Depois de extrair o ZIP, execute:

```powershell
npm install
npx expo install --fix
npx expo start -c
```

Se o Expo informar que `expo-print` ou `expo-sharing` não corresponde ao SDK instalado, execute `npx expo install expo-print expo-sharing` para selecionar as versões compatíveis com a instalação local.


## Conta profissional e estrutura do SQLite

O cadastro permite conta individual ou profissional. A conta profissional cria uma instituição com limite de quatro usuários, código de convite e perfis Administrador/Membro. Pessoas convidadas usam o código no cadastro e passam a acessar os registros associados à instituição pelo backend central quando a API está configurada. Administradores podem compartilhar o convite e remover membros; membros não podem excluir equipamentos nem administrar a equipe.

O SQLite inclui as tabelas `instituicoes`, `usuarios`, `equipamentos`, `contratos`, `responsaveis` e `historico`, com campos de associação à instituição, status do ativo e índices de consulta. Migrações adicionam colunas às instalações antigas sem exigir apagar o banco.

**Modo local:** quando a API não está configurada, os dados e convites ficam restritos ao banco SQLite do dispositivo. Para compartilhamento entre aparelhos, configure o modo central descrito abaixo.

### Limitação operacional da conta profissional nesta fase

No modo SQLite local, os convites são válidos apenas dentro daquele banco. No modo central, o código de convite é validado pelo backend e os membros compartilham os dados da instituição através do PostgreSQL.

O esquema de referência está em `database/schema.sql`. A aplicação também executa migrações automáticas ao abrir bancos de versões anteriores.

## Relatórios e exportações (primeira entrega)

A tela **Relatórios e exportações** permite gerar:

- Uma planilha Excel `.xlsx` com abas de resumo, inventário, contratos, responsáveis e histórico.
- Arquivos `.csv` individuais para inventário, contratos, responsáveis, histórico e resumo, com separador `;` e BOM UTF-8 para melhor abertura no Excel em português.

Os arquivos são gerados no dispositivo e podem ser compartilhados pelo menu nativo. Com a API configurada, as exportações consultam o PostgreSQL central; sem ela, consultam o SQLite local.

### Dependências adicionadas

- `expo-file-system` — gravação temporária dos arquivos exportados.
- `xlsx` — criação de planilhas Excel com múltiplas abas.

Instale as dependências com `npm install` antes de iniciar o Expo.


## API central PostgreSQL (modo compartilhado)

O diretório `server/` contém a API REST. Siga `server/README.md` para preparar PostgreSQL e executar o backend. No projeto Expo, copie `.env.example` para `.env` e ajuste `EXPO_PUBLIC_API_URL` para um endereço acessível pelo dispositivo. Não use `localhost` no celular físico; use o IP local do computador na mesma rede para testes ou HTTPS em hospedagem.

Com a API configurada, o aplicativo utiliza a autenticação do servidor (JWT + bcrypt) e centraliza equipamentos, histórico, perfil, equipe e exportações. Os relatórios Excel/CSV consultam a API central. A configuração não importa automaticamente contas e dados que existiam apenas no SQLite de instalações antigas; faça backup e planeje a migração dos dados legados antes de usar em produção.

### Verificação rápida

1. Inicie PostgreSQL e execute `server/sql/schema.postgresql.sql`.
2. Configure `server/.env` com `DATABASE_URL`, `JWT_SECRET` (mínimo 32 caracteres) e `PG_SSL`.
3. Em `server/`, execute `npm install` e `npm run dev`.
4. Abra `http://<servidor>:3333/health`; espere `ok: true` e `database: connected`.
5. No `.env` do Expo, configure `EXPO_PUBLIC_API_URL=http://<IP-do-servidor>:3333`, reinicie o Expo com `npx expo start -c` e teste cadastro, login, cadastro de equipamento e exportação.

**Antes de produção:** configurar HTTPS, CORS com origens restritas, backups/restauração, recuperação de senha, verificação de e-mail, limitação de tentativas e testes de segurança. A tela de contratos/responsáveis ainda é simplificada e a interface desktop e cobrança de assinaturas ficam para as próximas etapas.


## Modo offline e sincronização (versão de demonstração)

- A base SQLite local é inicializada mesmo quando a API central está configurada.
- Após login online, o app guarda um verificador de senha com salt e a sessão local para permitir autenticação offline neste dispositivo.
- Inventário e histórico são armazenados em cache local. Cadastro, edição e exclusão de equipamentos e novos eventos de histórico entram numa fila persistente quando a API não está acessível.
- A fila é processada automaticamente a cada 12 segundos enquanto o app está aberto e há uma sessão autenticada; também existe ação manual “Sincronizar agora”.
- A API aceita IDs de cliente em criação para que operações repetidas possam ser reprocessadas sem criar duplicatas.
- A sincronização precisa de um token ainda válido. Se o token expirar, conecte-se e faça login novamente antes de sincronizar.
- Limites conhecidos desta versão: o cadastro/login inicial, convites/equipe e atualização de perfil exigem conexão; o modo offline cobre o fluxo principal de inventário e histórico. Não há sincronização em background garantida pelo sistema operacional nem resolução avançada de conflitos entre múltiplos dispositivos.
- Para apresentação, teste em aparelho físico: faça login online, carregue inventário, ative modo avião, crie/edite/exclua equipamento e registre ocorrência, depois reative a conexão e confira a fila e os registros no servidor.


## Estrutura do projeto

A organização das pastas está documentada em [`docs/ESTRUTURA.md`](docs/ESTRUTURA.md). O histórico de implementação e o roteiro de teste offline ficam em `docs/`.

Para verificar os tipos antes de executar:

```bash
npm run typecheck
```


## Conta, perfil e contratos

- O perfil permite selecionar/remover uma foto, editar nome/e-mail e alterar a senha com confirmação da senha atual.
- A recuperação de senha usa código temporário enviado por e-mail pela API central. É necessário configurar `RESEND_API_KEY` e `EMAIL_FROM` no `.env` do servidor.
- A área Contratos foi separada em abas para contratos cadastrados e equipamentos locados, com resumo de vencimentos e ações de edição/exclusão.
- Para instalar a dependência de seleção de foto no ambiente local, execute `npx expo install expo-image-picker` na raiz do aplicativo e depois `npm install` para sincronizar o lockfile.
