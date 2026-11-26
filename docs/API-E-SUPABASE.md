# API do TechTag e Supabase

## Rotas da API (`server/src/server.js`) - 28 no total
Todas, exceto `/health`, `register`, `login`, `forgot-password` e `reset-password`, exigem login (token JWT). Cada usuário só enxerga os dados da própria instituição.

| Grupo | Rota | O que faz |
|---|---|---|
| Saúde (1) | `GET /health` | Mostra se a API e o banco estão conectados |
| Conta (7) | `POST /api/auth/register` | Cria conta individual, instituição nova ou entrada por convite |
| | `POST /api/auth/login` | Entra com e-mail e senha e devolve o token |
| | `GET /api/auth/me` | Dados do usuário logado e da instituição |
| | `PATCH /api/auth/me` | Edita nome e e-mail do perfil |
| | `POST /api/auth/change-password` | Bloqueada (403): a troca de senha exige confirmação por e-mail via `forgot-password` + `reset-password` |
| | `POST /api/auth/forgot-password` | Envia o código de recuperação por e-mail |
| | `POST /api/auth/reset-password` | Valida o código e define a nova senha |
| Equipamentos (4) | `GET/POST /api/equipamentos`, `PATCH/DELETE /api/equipamentos/:id` | Listar, cadastrar, editar e excluir (excluir só admin) |
| Contratos (4) | `GET/POST /api/contratos`, `PATCH/DELETE /api/contratos/:id` | Listar (todos) e criar, editar e excluir (somente administrador) contratos de locação |
| Responsáveis (4) | `GET/POST /api/responsaveis`, `PATCH/DELETE /api/responsaveis/:id` | Idem, para responsáveis |
| Histórico (4) | `GET/POST /api/historico` (+ `PATCH`/`DELETE`) | Listar e registrar eventos; editar e excluir são bloqueados (405) |
| Equipe (4) | `GET /api/equipe` | Lista os membros da instituição (conta profissional) |
| | `POST /api/equipe/entrar` | Usuário de conta individual entra em uma equipe pelo código de convite (vira membro) |
| | `DELETE /api/equipe/:id` | Admin remove um membro |
| | `POST /api/equipe/sair` | Membro sai da equipe |

## Rodar com Supabase
O Supabase é um PostgreSQL hospedado: o projeto continua usando a API do `server/`, só troca o banco.

1. Em supabase.com, crie um projeto e guarde a **senha do banco**.
2. Em **SQL Editor**, cole o conteúdo de `server/sql/supabase.sql` e execute (cria as tabelas e ativa o RLS).
3. Clique em **Connect** e copie a string do **Session pooler** (funciona em IPv4), no formato
   `postgresql://postgres.<ref>:<SENHA>@aws-0-<regiao>.pooler.supabase.com:5432/postgres`.
4. Em `server/.env` (copie de `.env.example`):
```
DATABASE_URL=<a string do passo 3>
PG_SSL=true
JWT_SECRET=<texto aleatório com 32+ caracteres>
PORT=3333
```
5. Na pasta `server`: `npm install` e `npm start`. Abra `http://localhost:3333/health`, que deve mostrar o banco conectado.
6. No `.env` do app: `EXPO_PUBLIC_API_URL=http://<IP-do-seu-PC>:3333` (celular e PC na mesma rede; não use `localhost`).
7. Reinicie com `npx expo start -c`. No Supabase, vá em **Table Editor** para ver os dados cadastrados.

Para a recuperação de senha por e-mail com a API, configure `RESEND_API_KEY` e `EMAIL_FROM` no `server/.env`.

## Colocar no ar para a apresentação (APK)
O endereço da API é gravado dentro do APK na hora do build (`EXPO_PUBLIC_API_URL`). Por isso, depois de publicar a API, é preciso gerar o APK de novo. Use uma URL **https** (APK de produção bloqueia http).

1. **Supabase:** siga os passos acima (SQL + Session pooler).
2. **Render (render.com):** New > Blueprint > selecione o repositório do GitHub (usa o `render.yaml`). Preencha `DATABASE_URL` (string do Supabase) e, se quiser e-mail, `RESEND_API_KEY`. Quando terminar, teste `https://<seu-servico>.onrender.com/health`.
3. **APK:** edite a URL em `eas.json` e rode `eas build -p android --profile preview`. Instale o APK novo.
4. As contas do modo local não existem no banco central: crie uma conta nova no APK.
5. Antes de apresentar, abra a URL `/health` para acordar a API (no plano gratuito ela dorme e a primeira chamada leva ~1 min).

## Regras de negócio validadas no servidor (equipamentos)
- Patrimônio é obrigatório apenas para equipamentos **Próprios**.
- Equipamento **Locado** precisa estar vinculado a um contrato existente da instituição (`contrato_id`).
- Tipos válidos: Desktop, Notebook, Servidor, Access Point (AP), Switch, Roteador, Firewall, Impressora, Tablet, Smartphone, Outro.
- Série de monitor só é aceita para Desktop e Servidor.
- Status válidos: em_uso, estoque (Disponível), manutencao, baixado. Equipamento em estoque ou baixado não pode ter responsável.
- Ao subir, a API atualiza sozinha a restrição de status do banco (aceita `baixado`).
- Limites de caracteres: número de série (equipamento e monitor) e número do contrato aceitam no máximo 20; hostname 30, patrimônio 20, marca 30, modelo 40, fornecedor 60, observações e descrições 300.

## Permissões (conta profissional)
- **Administrador:** gerencia contratos (criar, editar e excluir), exclui registros, convida e remove membros.
- **Membro:** cadastra e edita equipamentos, registra ocorrências e consulta os contratos (para vincular equipamentos locados); não altera contratos nem exclui registros.
- **Conta individual:** o usuário é administrador do próprio inventário e pode entrar em uma equipe por convite (`POST /api/equipe/entrar`); os dados individuais ficam guardados, mas não aparecem enquanto ele estiver na equipe.
- Telefone de responsável: 10 ou 11 dígitos (com DDD).
