# Contraste e senhas — o que mudou

## Contraste (WCAG AA)
- Textos secundários escurecidos (`#6B7A90`/`#63738A`/`#71839A`… → `#4A5B72`; terciários → `#5A6C84`): de ~2,3–4,4:1 para 5,4–6,5:1.
- Azul de ações unificado em `#075BB5` (texto branco: 4,4:1 → 6,6:1). Vale para botões, links, chips e filtros.
- Bordas de campos `#D9E3F0` (1,3:1) → `#7F93AE` (3,1:1). Chave do tema escuro: `#6F849F`.
- Placeholders com cor própria nos dois temas (antes eram cinza padrão, 2,8:1).
- Fontes de 10 px elevadas para 11–12 px; rótulos de campo em negrito.
- **Tema escuro derivado automaticamente** (`criarEstilosEscuros` em `app.styles.ts`): todo estilo claro ganha versão escura de alto contraste, inclusive telas que antes ficavam ilegíveis. Os ajustes manuais `*Escuro` continuam valendo por cima.
- Cores de status (Vencido/Atenção/Vigente) escurecidas para ≥ 4,5:1 e com variante no tema escuro.

## Troca de senha (Perfil > Segurança da conta)
- Campos com **Mostrar/Ocultar**, indicador de **força**, checklist de requisitos e aviso ao vivo de "senhas coincidem".
- Regra única app + servidor: 8+ caracteres, ao menos 1 letra e 1 número; nova ≠ atual.
- Servidor encerra as sessões de **outros dispositivos** (`senha_alterada_em`) e devolve token novo para o aparelho atual.
- E-mail de aviso "sua senha foi alterada" (se Resend estiver configurado).
- Botão com estado "Alterando…" (evita toques duplos).

## Recuperação de senha
- Fluxo em 2 passos, com campo de código otimizado (`oneTimeCode`), reenvio com contagem de 60 s e "Usar outro e-mail".
- Código agora com **HMAC** (ligado ao e-mail), comparação em tempo constante, gerado com `crypto.randomInt`.
- **Máx. 5 tentativas** por código; depois ele é invalidado.
- Limites: 1 pedido/min por e-mail, 10/h por IP, 20 tentativas/15 min por IP, 10 logins/15 min por IP+e-mail (valem para e-mails cadastrados ou não, sem revelar contas).
- Ao redefinir: sessões antigas invalidadas e cache de login offline da senha antiga apagado no aparelho.
- Mensagens de erro de senha em português vindas do servidor.

## Para atualizar
1. `server/`: `npm install` não precisa de pacote novo. Ao iniciar, a API cria sozinha as colunas `usuarios.senha_alterada_em` e `recuperacao_senhas.tentativas`.
2. Atrás de proxy (Render, Railway, Nginx): defina `TRUST_PROXY=true` no `.env`.
3. Códigos antigos pendentes deixam de valer: peça um novo código.
