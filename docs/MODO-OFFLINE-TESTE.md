# Teste de demonstração — modo offline do TechTag

## Preparação obrigatória (uma vez, com internet)

1. Inicie o PostgreSQL e a API seguindo `server/README.md`.
2. Crie o arquivo `.env` da API a partir de `server/.env.example`, configure `DATABASE_URL` e um `JWT_SECRET` aleatório com pelo menos 32 caracteres e aplique `server/sql/schema.postgresql.sql` no banco.
3. Configure `EXPO_PUBLIC_API_URL` no ambiente do app para apontar à API. Em celular físico, use o IP acessível do computador/servidor na rede, não `localhost`.
4. Execute `npm install` e `npx expo start`. Crie uma conta e entre online pelo menos uma vez.
5. Abra o inventário e aguarde os dados serem carregados. Isso cria o cache local para o modo offline.

## Roteiro para apresentar

1. Cadastre um equipamento e mostre que ele aparece no inventário.
2. Ative o modo avião.
3. Edite um equipamento, cadastre outro e registre uma ocorrência no histórico. A tela inicial mostra quantas alterações estão pendentes.
4. Feche e reabra o aplicativo, se o ambiente de teste permitir, e entre com a mesma conta usando o cache de autenticação offline.
5. Desative o modo avião. Com o app aberto e o token ainda válido, a fila tenta sincronizar automaticamente em intervalos de 12 segundos; também é possível tocar em **Sincronizar agora**.
6. Confirme que o indicador de pendências volta a zero e que o inventário/histórico é atualizado com o servidor.

## Limitações conhecidas desta versão de apresentação

- O primeiro cadastro/login exige internet; o login offline só funciona para uma conta que já entrou online nesse dispositivo.
- O fluxo offline cobre consulta do cache, CRUD de equipamentos e criação de eventos no histórico. Cadastro de conta, convites/equipe e atualização do perfil ainda exigem conexão.
- A sincronização automática ocorre enquanto o aplicativo está aberto; não há garantia de sincronização em segundo plano após o sistema encerrar o app.
- O token de API tem validade. Se expirar, conecte-se e entre novamente para renovar a sessão antes de sincronizar.
- Conflitos (por exemplo, duas pessoas alterando o mesmo equipamento offline em dispositivos diferentes) ainda não têm uma tela de resolução avançada; faça a demonstração com um único dispositivo offline.
- O código foi verificado quanto à sintaxe TypeScript/JSX e sintaxe JavaScript do servidor. A instalação de dependências e o build completo não puderam ser executados neste ambiente, portanto faça o teste de execução local antes da apresentação.
