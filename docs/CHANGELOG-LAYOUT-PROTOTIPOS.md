# Layout conforme os protótipos

- Telas refeitas: login (com "ou" e Google), criar conta (individual/profissional, instituição/convite), dashboard, lista, detalhes (abas Informações/Contrato/Histórico), leitor QR em tela cheia, contratos (Todos/Vigentes/Vencendo), contrato de locação, usuário responsável (com histórico), cadastro/edição, histórico com timeline, perfil e minha equipe.
- Novos campos do equipamento: patrimônio, marca, modelo e tipo (coluna `tipo_equipamento`, criada automaticamente no SQLite e na API).
- Responsável: dados (e-mail, telefone, setor, unidade) e transferências registradas no histórico.
- Vencimento: "Atenção" até 90 dias; "Vencido" após a data.
- Tema escuro removido (os protótipos são só claros).
- Login com Google: removido (fora do escopo da Fase 1).

## Atualização: tema escuro, datas, recuperação de senha e banco
- Tema: Meu perfil > Aparência (automática, clara ou escura). Preferência salva no aparelho (`src/styles/TemaContext.tsx`, paletas em `src/styles/tema.ts`).
- Datas: componente `CampoData` (máscara DD/MM/AAAA, calendário nativo, validação e atalhos +6 meses / +1 ano...).
- Recuperação de senha: com API, código de 6 dígitos por e-mail (com indicador de passos); sem API, código de recuperação (XXXXX-XXXXX, guardado só como hash+salt, uso único, bloqueio após 5 erros). Gerado ao criar a conta e regenerável em Alterar senha.
