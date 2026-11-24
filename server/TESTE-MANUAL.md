# Teste manual da API TechTag

Depois de configurar PostgreSQL, executar o schema e iniciar a API (`npm run dev`), faça estes testes.

## 1. Saúde do servidor

```bash
curl http://localhost:3333/health
```

Esperado: `{"ok":true,"service":"TechTag API","database":"connected"}`.

## 2. Criar uma conta de teste

```bash
curl -X POST http://localhost:3333/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"nome":"Admin Teste","email":"admin.teste@example.com","senha":"TrocarSenha123!","tipo":"profissional","nomeInstituicao":"Empresa de Teste"}'
```

Guarde o campo `token` retornado. Não use dados ou senhas reais neste teste.

## 3. Consultar o perfil e os recursos

Substitua `TOKEN` pelo token de teste:

```bash
curl http://localhost:3333/api/auth/me -H "Authorization: Bearer TOKEN"
curl http://localhost:3333/api/equipamentos -H "Authorization: Bearer TOKEN"
curl http://localhost:3333/api/contratos -H "Authorization: Bearer TOKEN"
curl http://localhost:3333/api/responsaveis -H "Authorization: Bearer TOKEN"
curl http://localhost:3333/api/historico -H "Authorization: Bearer TOKEN"
```

## 4. Cadastrar equipamento de teste

```bash
curl -X POST http://localhost:3333/api/equipamentos \
  -H "Authorization: Bearer TOKEN" -H "Content-Type: application/json" \
  -d '{"hostname":"PC-TESTE-01","tipo":"Proprio","status":"em_uso","numero_serie_desktop":"SERIE-TESTE","responsavel":"Admin Teste","monitores":[]}'
```

O retorno deve conter o `id` UUID do equipamento. Confirme que ele aparece no `GET /api/equipamentos` e que o app, com `EXPO_PUBLIC_API_URL` apontando para essa API, consegue listar, editar e exportar os dados.

## 5. Teste de isolamento

Crie uma segunda conta individual e confirme que o inventário dela não contém `PC-TESTE-01`. Não teste com dados sensíveis.

> O ambiente precisa estar com HTTPS e credenciais fortes antes de receber dados reais. Este roteiro é de validação manual, não substitui testes automatizados de segurança e integração.
