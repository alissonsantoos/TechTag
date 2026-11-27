# Otimização local

- Faixa de conexão e engrenagem removidas.
- Equipamentos, histórico, responsáveis e contratos usam fila persistente antes da rede.
- Sincronização periódica, uma execução por vez, com instituição verificada.
- Pendências antigas sem instituição são preservadas e bloqueiam o envio até revisão. No perfil, abra Sincronização e confirme a origem somente se tiver certeza.
- Não limpar dados do aplicativo. A migração SQLite acrescenta uma coluna, sem apagar a fila.
- Recuperação de senha e backend mantidos.
- TypeScript e sintaxe do servidor verificados; testes em dispositivo e banco real ainda necessários.
