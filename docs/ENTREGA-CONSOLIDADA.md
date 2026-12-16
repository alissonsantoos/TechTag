# TechTag 0.7.0 — candidato de desenvolvimento
Base 0.6.0 preservada. Não é versão certificada para produção.

- Mobile: consulta da assinatura central, tela Minha assinatura, bloqueio quando a validação falha, verificação local de limite de equipamentos e acesso a contratos. O modo central exige validação online; o modo local independente existente continua disponível se não houver URL configurada. Não distribuir APK comercial sem URL central. A fila offline existente permanece, mas o acesso offline prolongado fica restrito. Não há licença offline assinada.
- Web: histórico dos pagamentos confirmados da instituição; contratação direta anterior preservada. Página comercial demonstrativa em /comercial.html.
- Backend: reconciliação periódica de pagamentos pendentes a cada minuto enquanto o processo estiver ativo, além do webhook e da consulta manual existentes. Sandbox apenas. Não há cobrança recorrente, estorno automatizado nem recuperação completa de cobranças interrompidas.
- Render: variáveis comerciais adicionadas ao blueprint; nenhum deploy realizado.
- Windows: INICIAR-WEB-E-API.ps1 instala dependências e inicia os dois serviços em terminais separados; não encerra processos automaticamente.

## Configuração e validação
Copiar os .env privados da versão anterior para as respectivas pastas, usar banco de testes isolado e backup. Rotacionar credenciais anteriormente expostas. Rodar o script PowerShell a partir da raiz ou iniciar server e web separadamente. No Mobile, configurar EXPO_PUBLIC_API_URL para um endereço acessível pelo dispositivo, não localhost. Para produção, usar HTTPS, CORS restrito e webhook público autenticado.

## Bloqueadores de lançamento
Recorrência, cancelamentos/estornos e inadimplência completos; políticas das lojas; licença offline segura; verificação de e-mail; termos de uso e privacidade revisados; testes de isolamento multi-instituição, concorrência, pagamentos e segurança; compilação Web e APK; implantação e monitoramento. Não cobrar clientes reais até concluir esses itens. Não houve acesso a contas externas nem testes integrados reais.
