# TechTag SaaS 0.3.0

Atualização incremental da 0.2.0. Preserve os arquivos .env locais (não estão no ZIP). Faça backup e teste em banco separado antes de iniciar; o servidor executa as migrações 001 e 002 automaticamente.

## Configuração
No Supabase SQL Editor, consulte `SELECT id, nome, email FROM usuarios WHERE ativo = true;` e identifique exclusivamente sua própria conta. Copie o UUID para `SUPER_ADMIN_USER_ID` em `server/.env`. Não use o ID da instituição. Sem essa variável o painel fica desativado. O acesso é validado pelo backend a cada requisição; não existe cadastro público de super admin. Reinicie a API. Configure `VITE_API_URL=http://localhost:3333` em web/.env e reinicie Vite. Entre com a conta selecionada. O menu Super Admin aparecerá. Para revogar, remova a variável e reinicie. Não compartilhe a conta.

## Recursos
Minha assinatura, comparação dos planos, lista de instituições, consumo, edição manual de plano/status/vencimento, auditoria das mudanças e indicadores nominais (não recebimentos). A migração 002 cria apenas saas_auditoria. Mudanças de plano incompatíveis com tipo de conta ou consumo são rejeitadas; conversão de conta ainda não implementada. Não há pagamento automático nem checkout. Mobile preservado. Não publicar antes de testar permissões, concorrência, migrações, restrições e fluxos existentes.

## Testes manuais
1. Entrar como proprietário e conferir painel; entrar como outro usuário e verificar ausência do menu e HTTP 403 nas rotas platform.
2. Conferir Minha assinatura e quatro planos.
3. Em instituição de teste, alterar status e vencimento, conferir atualização e registro em saas_auditoria.
4. Tentar plano incompatível e verificar HTTP 409 sem mudança.
5. Testar inventário, contratos, documentos e login Web/Mobile. Não usar clientes reais para testes de suspensão.
