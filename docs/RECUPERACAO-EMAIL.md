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

## EmailJS no Render (modo central)
No painel do serviço existente, abra Environment e adicione:
- `EMAIL_PROVIDER=emailjs`
- `EMAILJS_SERVICE_ID`: ID do serviço Gmail.
- `EMAILJS_TEMPLATE_ID`: ID do template de recuperação.
- `EMAILJS_PUBLIC_KEY`: chave pública da conta.
- `EMAILJS_PRIVATE_KEY`: chave privada da conta, somente no servidor.

Habilite chamadas de aplicações não navegador nas configurações de segurança do EmailJS. O template deve usar `{{to_email}}` no destinatário e `{{codigo}}` no corpo. Não coloque a chave privada no Expo ou Git. Preserve DATABASE_URL, JWT_SECRET e PG_SSL. Faça deploy do backend atualizado antes de gerar o APK: a nova rota `/api/auth/verify-reset-code` é necessária. O modo Resend continua disponível; o remetente de teste do Resend não entrega para destinatários arbitrários. Com EmailJS, apenas o código é enviado, sem o aviso separado de senha alterada. O envio exige internet, inclusive no modo local.

Teste: solicite código para uma conta cadastrada, confira a caixa de entrada/spam, tente código incorreto, valide o correto, redefina a senha e entre novamente. Confirme que o código não pode ser reutilizado e que a senha anterior não funciona neste aparelho. Não publique credenciais nos logs.
