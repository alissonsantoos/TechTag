# Refatoração técnica
- Equipamentos usa segmentos e cartões de Contratos, mantendo busca e filtros.
- Indicador textual de conexão substitui faixa colorida.
- Login cache não consulta equipe pela rede; reautenticação descarta respostas após logout.
- Recuperação central valida código antes de avançar, usa transação e bloqueio de linha na redefinição; EmailJS opcional no backend.
- Envio local e central com timeout; configuração de banco preservada.
- Validação realizada: sintaxe JavaScript e transpile TypeScript/TSX. Sem dependências instaladas, banco, credenciais ou dispositivo, não foi possível validar tipos completos, executar testes integrados ou verificar entrega de e-mail. Não houve commit/push.
