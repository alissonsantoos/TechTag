# Recuperação de senha por e-mail (sem API própria)

O app gera um código de 6 dígitos, guarda só o hash (validade 15 min, 5 tentativas, uso único) e envia o e-mail pelo serviço gratuito EmailJS.

## Configurar o EmailJS (emailjs.com)
1. Crie uma conta e, em **Email Services**, conecte seu Gmail (ou outro). Copie o **Service ID**.
2. Em **Email Templates**, crie um template:
   - **To Email**: `{{to_email}}`
   - **Subject**: `TechTag - código de recuperação de senha`
   - **Conteúdo**: `Olá, {{to_name}}! Seu código de recuperação do {{app_name}} é {{codigo}}. Ele vale por {{validade}}.`
   - Copie o **Template ID**.
3. Em **Account > General**, copie a **Public Key**.
4. Em **Account > Security**, habilite o uso da API do EmailJS por aplicativos não-navegador (necessário para apps mobile).
5. Preencha no `.env` da raiz do projeto:
```
EXPO_PUBLIC_EMAILJS_SERVICE_ID=...
EXPO_PUBLIC_EMAILJS_TEMPLATE_ID=...
EXPO_PUBLIC_EMAILJS_PUBLIC_KEY=...
```
6. Reinicie com `npx expo start -c`.

Observação: a chave pública do EmailJS fica embutida no app (é como o serviço funciona sem servidor). Para produção, use a API do projeto (`server/`), que envia o e-mail pelo servidor.
