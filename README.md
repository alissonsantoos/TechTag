# TechTag — Inventário e Gestão de Ativos de TI com QR Code

Aplicativo mobile (React Native + Expo SDK 58 + TypeScript) para controlar equipamentos de TI: cada equipamento recebe uma etiqueta com QR Code; ao escanear, o técnico vê os dados, o responsável, o contrato de locação e o histórico, e pode registrar manutenções e ocorrências.

## Funcionalidades

- **Acesso:** cadastro e login (conta individual ou profissional), recuperação de senha por e-mail com código, edição de perfil, tema claro/escuro/automático e alertas configuráveis.
- **Equipamentos:** cadastro, edição e exclusão (só administrador), busca e filtros, status (em uso, disponível, em manutenção, baixado), marca e modelo dinâmicos, patrimônio obrigatório só para equipamentos próprios e série do monitor só para Desktop/Servidor.
- **Contratos de locação:** filtros Todos, Vigentes, Vencendo e Vencidos, prazo restante e equipamentos vinculados. Equipamento locado precisa estar ligado a um contrato existente.
- **Responsáveis:** pessoa que usa o equipamento; as trocas ficam registradas no histórico.
- **QR Code:** geração da etiqueta (PDF) e leitura pela câmera.
- **Histórico:** registro automático (cadastro, atualização, transferência) e lançamento manual de manutenções e ocorrências.
- **Equipe:** até 4 pessoas por instituição e convite por código. Só o administrador cria, edita e exclui contratos; os membros cadastram ativos. Quem tem conta individual pode entrar em uma equipe pelo código (Meu perfil > Entrar em uma equipe).
- **Relatórios:** exportação em Excel e CSV.
- **Limites de campos:** número de série e número de contrato com no máximo 20 caracteres (conferido no app e na API).

## Modos de funcionamento

No modo central o login é imediato: o aparelho que já entrou uma vez guarda a conta (só o hash da senha) e a sessão, entra na hora mesmo sem internet ou com o servidor em repouso, e confirma com o servidor em segundo plano. Uma faixa no topo da tela indica a conexão: verde = online, amarelo = offline (as alterações ficam numa fila e sincronizam sozinhas). O primeiro acesso em um aparelho novo precisa de conexão.

| Modo | Como ativar | Onde ficam os dados |
|---|---|---|
| Local | `EXPO_PUBLIC_API_URL` vazia | SQLite do aparelho (`techtag.db`) |
| Central | `EXPO_PUBLIC_API_URL` com o endereço da API | PostgreSQL (Supabase) via API em `server/`, com cópia offline no aparelho |

## Executar o app

```
npm install
cp .env.example .env        # preencha as variáveis necessárias
npx expo start -c
```

Variáveis do app (`.env` na raiz, nunca vai para o Git):

- `EXPO_PUBLIC_API_URL`: endereço da API (modo central), sem `/` no final.
- `EXPO_PUBLIC_EMAILJS_SERVICE_ID`, `EXPO_PUBLIC_EMAILJS_TEMPLATE_ID`, `EXPO_PUBLIC_EMAILJS_PUBLIC_KEY`: envio do código de recuperação no modo local (veja `docs/RECUPERACAO-EMAIL.md`).

Depois de alterar o `.env`, reinicie com `npx expo start -c`.

## API e banco central

A API (Node.js/Express) fica em `server/` e usa PostgreSQL. As rotas, as regras de negócio e o passo a passo de Supabase e Render estão em `docs/API-E-SUPABASE.md`. O banco é criado com `server/sql/supabase.sql`.

## Gerar o APK (Android)

O endereço da API é gravado no app na hora do build, por isso o `eas.json` traz `EXPO_PUBLIC_API_URL` em cada perfil.

```
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

Faça o build depois que a API estiver atualizada no Render.

## Scripts

- `npm start`: inicia o Expo.
- `npm run android` / `npm run ios`: abre no emulador.
- `npm run typecheck`: confere os tipos.
- `npm run lint`: executa o lint do Expo.

## Estrutura

Veja `docs/ESTRUTURA.md`.
