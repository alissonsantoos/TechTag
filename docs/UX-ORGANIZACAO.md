# Organização da navegação TechTag

## Navegação principal
- **Início**: resumo e vencimentos próximos.
- **Equipamentos**: inventário, filtros e cadastro de ativos.
- **Ler QR**: leitura de etiquetas.
- **Contratos**: consulta de equipamentos locados e vencimentos.

## Menu lateral
O menu lateral fica acessível pelo ícone hambúrguer na tela inicial e reúne opções secundárias: histórico e ocorrências, relatórios/exportações, responsáveis, equipe (em contas profissionais), perfil e sair da conta.

## Redução de redundâncias
- Removido o botão de opções no canto superior direito.
- Removido o item inferior “Mais”, que duplicava o acesso ao perfil/menu secundário.
- Removidos botões de sair e voltar ao início das telas internas; a seta superior é usada para retornar.
- Removidos atalhos repetidos da tela inicial que já existem na navegação inferior ou no menu lateral.

O código-fonte continua separado das dependências instaláveis para manter o pacote ZIP leve. Execute `npm install` na raiz e na pasta `server` para restaurar as dependências.
