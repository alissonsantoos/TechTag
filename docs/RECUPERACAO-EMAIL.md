# Recuperação e troca de senha por e-mail

A troca e a recuperação de senha exigem sempre um código enviado ao e-mail da conta (6 dígitos, validade de 15 minutos, 5 tentativas, uso único).

## Com a API (modo central)
O servidor envia o e-mail pelo Resend. Configure no `server/.env` (ou no painel do Render):
- `RESEND_API_KEY`: chave criada em resend.com.
- `EMAIL_FROM`: remetente, por exemplo `TechTag <onboarding@resend.dev>`. Sem domínio verificado, o Resend só entrega para o e-mail da sua própria conta.

## Sem API (modo local)
O app gera o código, guarda só o hash e envia o e-mail pelo EmailJS (emailjs.com, plano gratuito):
1. Em **Email Services**, conecte seu Gmail e copie o **Service ID**.
2. Em **Email Templates**, crie um template com **To Email** `{{to_email}}`, assunto `TechTag - código de recuperação` e texto `Olá, {{to_name}}! Seu código é {{codigo}}. Vale por {{validade}}.` Copie o **Template ID**.
3. Em **Account > General**, copie a **Public Key**.
4. Em **Account > Security**, habilite o uso da API por aplicativos que não são de navegador.
5. No `.env` da raiz:
```
EXPO_PUBLIC_EMAILJS_SERVICE_ID=service_xxxxx
EXPO_PUBLIC_EMAILJS_TEMPLATE_ID=template_xxxxx
EXPO_PUBLIC_EMAILJS_PUBLIC_KEY=xxxxxxxx
```
6. Reinicie com `npx expo start -c`.

A chave pública do EmailJS fica dentro do app, o que é aceitável para demonstração. Em produção, use o modo central.
