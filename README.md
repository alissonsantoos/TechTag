# TechTag — Inventário e Gestão de Ativos de TI

Aplicativo mobile desenvolvido em **React Native, Expo e TypeScript** para gerenciamento e rastreamento de ativos de TI por QR Code.

O TechTag permite cadastrar equipamentos, acompanhar contratos e vencimentos, gerenciar responsáveis e consultar o histórico de movimentações, com suporte a funcionamento offline e sincronização com banco de dados central.

## Funcionalidades

- Cadastro, consulta, edição e exclusão de equipamentos.
- Geração e leitura de QR Codes.
- Pesquisa por hostname, série ou responsável.
- Dashboard com indicadores do inventário.
- Gestão de contratos e vencimentos.
- Cadastro e consulta de responsáveis.
- Histórico de alterações e ocorrências.
- Contas individuais e profissionais.
- Gestão de instituições e equipes.
- Armazenamento local e sincronização offline.
- Exportação de relatórios Excel e CSV.
- Geração de etiquetas em PDF.
- Perfil com edição de dados e foto.

## Tecnologias

- React Native
- Expo SDK 58
- TypeScript
- Expo Router
- SQLite
- Node.js e Express
- PostgreSQL
- JWT e bcrypt
- Expo Camera
- React Native QRCode SVG
- Expo EAS Build

## Arquitetura

O aplicativo utiliza SQLite para armazenamento local e funcionamento offline.

Quando conectado à API REST, utiliza PostgreSQL como banco central, permitindo compartilhar equipamentos e históricos entre os membros autorizados de uma instituição.

A sincronização utiliza uma fila persistente de operações para processar alterações realizadas durante períodos sem conexão.

## Instalação

**Requisitos:** Node.js e dependências compatíveis com Expo SDK 58.

```bash
npm install
npx expo start -c
```

Para validar o projeto:

```bash
npm run typecheck
npx expo-doctor
```

## Backend

O servidor está localizado no diretório `server/`.

```bash
cd server
npm install
npm run dev
```

Configure as variáveis de ambiente conforme os arquivos `.env.example` e as instruções em `server/README.md`.

Para utilizar o banco central, configure `EXPO_PUBLIC_API_URL` no ambiente do aplicativo.

## Compilação

O projeto utiliza Expo EAS Build.

**Android — APK:**

```bash
npx eas-cli@latest build --platform android --profile preview
```

**iOS:**

```bash
npx eas-cli@latest build --platform ios --profile production
```

A distribuição iOS pelo TestFlight exige uma conta ativa no Apple Developer Program.

## Status do projeto

- [x] Aplicativo Android compilado em APK.
- [x] Integração com Expo EAS.
- [x] Estrutura de API central e PostgreSQL.
- [x] Persistência local com SQLite.
- [x] CRUD de equipamentos.
- [x] Geração e leitura de QR Code.
- [ ] Distribuição iOS pelo TestFlight.
- [ ] Publicação na Google Play Store.
- [ ] Aprimoramentos de segurança e sincronização.

## Documentação

Consulte a pasta [`docs/`](docs/) para instruções técnicas, estrutura do projeto, testes offline, configurações de autenticação e roteiro de demonstração.

---

**TechTag — Inventário e Gestão de Ativos de https://expo.dev/accounts/alisson_k/projects/TechTag/builds/777ffd2d-f194-4ca1-af53-b5c3989aa486


