# Estrutura do projeto

```text
TechTag/
├── assets/images/           # Ícone, splash e logo
├── docs/
│   ├── API-E-SUPABASE.md    # Rotas da API, regras de negócio, Supabase e Render
│   ├── RECUPERACAO-EMAIL.md # Envio do código de recuperação (EmailJS)
│   └── ESTRUTURA.md
├── server/                  # API Node.js/Express + PostgreSQL
│   ├── src/server.js        # Rotas, validações e regras de negócio
│   ├── sql/                 # schema.postgresql.sql e supabase.sql
│   └── docker-compose.yml   # PostgreSQL local (opcional)
├── src/
│   ├── app/
│   │   ├── _layout.tsx      # Layout raiz (Expo Router)
│   │   └── index.tsx        # Telas e lógica do aplicativo
│   ├── components/
│   │   ├── Icone.tsx        # Ícones SVG
│   │   └── ui.tsx           # Cabeçalho, campos, seletor, data, barra inferior
│   ├── database/banco.ts    # SQLite local: tabelas e migrações
│   ├── services/api.ts      # Cliente HTTP da API central
│   ├── styles/
│   │   ├── tema.ts          # Paletas clara/escura e estilos
│   │   └── TemaContext.tsx  # Tema escolhido e salvo no aparelho
│   ├── types/index.ts       # Tipos compartilhados
│   └── utils/
│       ├── datas.ts         # Formatação e validação de datas
│       ├── limites.ts       # Limites de caracteres e máscara de telefone
│       └── senha.ts         # Regras de força da senha
├── app.json                 # Configuração do Expo
├── eas.json                 # Perfis de build (APK)
├── render.yaml              # Deploy da API no Render
└── package.json
```
