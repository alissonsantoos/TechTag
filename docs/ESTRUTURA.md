# Estrutura do projeto TechTag

```text
TechTag/
├── assets/                 # Ícones, splash e imagens da aplicação
├── database/               # Esquema SQLite local
├── docs/                   # Histórico de implementação e roteiro offline
├── server/                 # API REST, PostgreSQL e configuração Docker
│   ├── sql/                 # Esquema PostgreSQL
│   └── src/                 # Código da API Express
├── src/
│   ├── api.ts               # Cliente HTTP e sessão da API
│   ├── app/                 # Rotas e telas Expo Router
│   ├── components/          # Componentes reutilizáveis
│   ├── constants/           # Tema e constantes
│   ├── hooks/               # Hooks compartilhados
│   └── styles/              # Estilos das telas
├── .env.example             # Modelo de configuração do aplicativo
├── app.json                 # Configuração Expo
├── package.json             # Scripts e dependências mobile
└── README.md                # Guia principal
```

## Comandos principais

Na pasta `TechTag/`:

```bash
npm install
npm run typecheck
npx expo start
```

Na pasta `TechTag/server/`, para iniciar a API:

```bash
npm install
npm run dev
```

Os arquivos `.env` são locais e não devem ser compartilhados. Copie os modelos `.env.example` e preencha os valores no seu ambiente.
