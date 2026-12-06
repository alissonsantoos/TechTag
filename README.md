
# TechTag — Inventário e Gestão de Ativos de TI

O TechTag é um aplicativo mobile desenvolvido para auxiliar profissionais de suporte e infraestrutura de TI no gerenciamento de equipamentos, contratos de locação, responsáveis e históricos de manutenção.

A aplicação utiliza QR Code para identificação dos ativos, permitindo consultar informações e registrar ocorrências diretamente pelo smartphone. Possui funcionamento online e offline, com armazenamento local e sincronização automática com o banco de dados central.

## Download

O aplicativo está disponível para dispositivos Android.

[Baixar TechTag — APK](https://expo.dev/accounts/alisson_k/projects/TechTag/builds/739f7381-b154-4886-8573-2610fa9da512)

## Funcionalidades

- Cadastro, autenticação e recuperação de senha por e-mail.
- Gerenciamento de equipamentos próprios e locados.
- Controle de contratos de locação e seus vencimentos.
- Cadastro e vinculação de responsáveis aos equipamentos.
- Geração de etiquetas em PDF com QR Code.
- Identificação de equipamentos pela câmera do dispositivo.
- Histórico de alterações, transferências e manutenções.
- Gerenciamento de equipes com até quatro integrantes por instituição.
- Controle de acesso por perfis de administrador e membro.
- Exportação de relatórios em Excel e CSV.
- Funcionamento offline com sincronização automática.
- Temas claro, escuro e automático.

## Tecnologias utilizadas

| Tecnologia | Finalidade |
|---|---|
| React Native | Desenvolvimento mobile |
| Expo SDK 58 | Desenvolvimento e compilação |
| TypeScript | Linguagem de programação |
| Expo Router | Navegação |
| Node.js e Express | API REST |
| SQLite | Armazenamento local |
| PostgreSQL | Banco de dados central |
| Supabase | Hospedagem do banco de dados |
| Render | Hospedagem da API |
| JWT | Autenticação |
| EmailJS | Recuperação de senha no modo local |
| EAS Build | Geração do APK |

## Arquitetura

O TechTag utiliza uma arquitetura híbrida, composta por uma aplicação mobile, uma API REST e dois mecanismos de armazenamento.

- **Aplicação mobile:** interface e interação com o usuário.
- **SQLite:** armazenamento local e operações offline.
- **API REST:** autenticação, validação, regras de negócio e comunicação com o banco central.
- **PostgreSQL:** armazenamento centralizado e compartilhamento de informações entre dispositivos.
- **Render e Supabase:** infraestrutura de hospedagem em nuvem.

As alterações realizadas sem conexão são armazenadas localmente e sincronizadas quando a comunicação com o servidor é restabelecida.

O primeiro acesso em um novo dispositivo, no modo central, exige conexão com a internet.

## Executando o projeto

Clone o repositório:

```bash
git clone https://github.com/alissonsantoos/TechTag.git
cd TechTag
```

Instale as dependências:

```bash
npm install
```

Crie o arquivo `.env` a partir do `.env.example` e configure as variáveis de ambiente necessárias.

Para utilizar o modo central, informe o endereço da API na variável `EXPO_PUBLIC_API_URL`. Caso esteja vazia, o aplicativo funcionará no modo local.

Inicie a aplicação:

```bash
npx expo start -c
```

## Gerando o APK

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

As configurações de compilação estão disponíveis no arquivo `eas.json`.

## Documentação

- [Estrutura do projeto](docs/ESTRUTURA.md)
- [Configuração da API e Supabase](docs/API-E-SUPABASE.md)
- [Recuperação de senha por e-mail](docs/RECUPERACAO-EMAIL.md)

## Autor

**Alisson Kauan Silva Santos**

Estudante de Sistemas de Informação e profissional de Suporte e Infraestrutura de TI.

[GitHub](https://github.com/alissonsantoos)
