# TechTag API + PostgreSQL (primeira etapa da migração)

Este diretório contém a base do backend centralizado: esquema PostgreSQL, API REST, autenticação JWT e separação dos dados por instituição. O aplicativo Expo já possui modo central quando `EXPO_PUBLIC_API_URL` está configurada: autenticação, inventário de equipamentos, histórico, perfil, equipe e relatórios consultam a API. Sem a variável, o app continua no modo SQLite local para desenvolvimento. Contratos/responsáveis possuem endpoints na API, mas suas telas ainda são simplificadas/derivadas; a interface desktop, modo offline é suportado no fluxo principal de inventário/histórico pelo cache SQLite do aplicativo e fila persistente; interface desktop e assinaturas comerciais ficam para etapas seguintes.

## Requisitos

- Node.js 20 ou superior
- PostgreSQL 15 ou superior (local ou hospedado)

## Configurar o banco

1. Crie um banco dedicado chamado `techtag` e um usuário de aplicação com permissões apenas nesse banco.
2. Execute `sql/schema.postgresql.sql` no banco, usando `psql` ou o editor SQL do provedor.
3. Copie `.env.example` para `.env` e preencha `DATABASE_URL`, `JWT_SECRET` e `PG_SSL` conforme o provedor.
4. Não compartilhe o `.env`, não o envie ao Git e nunca coloque a URL do banco nem `JWT_SECRET` no aplicativo mobile.
5. Instale e execute:

```bash
npm install
npm run dev
```

Teste `GET http://localhost:3333/health`; a resposta deve indicar `database: connected`.

## Endpoints disponíveis

- `POST /api/auth/register` — cria conta individual ou profissional; para entrar em uma empresa, informe `codigoConvite` no cadastro.
- `POST /api/auth/login` — autentica e devolve JWT.
- `GET/PATCH /api/auth/me` — consulta e atualização do perfil e instituição da sessão.
- `GET/POST/PATCH/DELETE /api/equipamentos`
- `GET/POST/PATCH/DELETE /api/contratos`
- `GET/POST/PATCH/DELETE /api/responsaveis`
- `GET/POST/DELETE /api/historico` (histórico é imutável; registre eventos novos)
- `GET /api/equipe`, `DELETE /api/equipe/:id` e `POST /api/equipe/sair` — gestão da equipe empresarial.

Envie `Authorization: Bearer <token>` nas rotas autenticadas. Os endpoints filtram os registros pela instituição do usuário autenticado. A exclusão de registros e a gestão da equipe são restritas ao administrador.

## Modelo de conta

- `individual`: instituição isolada com limite inicial de 1 usuário.
- `profissional`: instituição com código de convite e limite inicial de 4 usuários, conforme a Fase 1.
- O limite de quatro membros é regra inicial do projeto; planos comerciais poderão alterar limites depois.

## Segurança e observações importantes

- Senhas são armazenadas com bcrypt, não em texto puro nem com SHA-256 simples.
- Use HTTPS em produção e configure `CORS_ORIGIN` para os domínios/origens necessários.
- O banco deve aceitar conexões apenas do backend quando o provedor permitir. Use TLS (`PG_SSL=true`) em hospedagem gerenciada que exija SSL.
- Faça backup e teste de restauração antes de migrar dados reais do SQLite.
- A migração de dados já cadastrados no SQLite ainda precisa de um importador explícito; não apague o arquivo local antes de validar contagens e amostras.
- Antes de produção, adicionar verificação de e-mail, recuperação de senha, rate limiting, logs de auditoria, política de retenção e testes automatizados.

## PostgreSQL local com Docker (opcional)

Crie um `.env` neste diretório contendo `POSTGRES_PASSWORD` com uma senha forte e diferente de qualquer senha real. Execute `docker compose up -d postgres`. O volume `techtag_pgdata` persiste os dados. O mapeamento fica restrito a `127.0.0.1` por segurança. Para a API local, use uma `DATABASE_URL` compatível com o usuário, senha, host e banco configurados.


### Idempotência do modo offline

As criações em `/api/equipamentos`, `/api/historico`, `/api/contratos` e `/api/responsaveis` aceitam um `id` UUID enviado pelo cliente. Repetir a mesma criação com o mesmo ID dentro da mesma instituição retorna o registro já existente em vez de duplicá-lo.


## Recuperação de senha por e-mail

A API implementa alteração de senha autenticada e recuperação por código de 6 dígitos, com validade de 15 minutos. Para enviar os códigos, configure no arquivo `.env` do servidor:

- `RESEND_API_KEY`: chave da conta Resend.
- `EMAIL_FROM`: remetente verificado no Resend, por exemplo `TechTag <noreply@seudominio.com>`.

Use valores reais somente no `.env` do servidor, nunca no GitHub. Sem essas configurações, o aplicativo informa que a recuperação por e-mail ainda não está habilitada. A tabela `recuperacao_senhas` é criada automaticamente quando a API inicia e também está descrita em `sql/schema.postgresql.sql`.
