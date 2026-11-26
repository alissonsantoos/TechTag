# Login e cadastro com Google

Funciona **somente em development build** (não no Expo Go) e com a API central ativa (`EXPO_PUBLIC_API_URL`).

## 1. Google Cloud Console
1. Crie um projeto e configure a tela de consentimento OAuth.
2. Em *Credenciais*, crie dois clientes OAuth:
   - **Aplicativo da Web** → copie o *ID do cliente* (é o que o app e a API usam).
   - **Android** → pacote `br.com.techtag.app` (igual ao `app.json`) e o **SHA-1** do keystore usado no build.
     - Build local de debug: `cd android && ./gradlew signingReport`
     - EAS: `eas credentials`

## 2. Variáveis
- App (`.env` na raiz): `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<ID do cliente Web>`
- API (`server/.env`): `GOOGLE_CLIENT_ID=<mesmo ID do cliente Web>`

## 3. Gerar o app
```
npm install
npx expo run:android      # ou: eas build --profile development --platform android
npx expo start --dev-client
```

## Como funciona
O app obtém o `idToken` pelo Google Sign-In e envia para `POST /api/auth/google`. A API valida o token no Google (emissor, público = seu ID Web, e-mail verificado). Se o e-mail já existe, entra; se não existe e `cadastrar=true`, cria a conta (individual, instituição nova ou convite). Contas criadas assim recebem uma senha aleatória; para definir uma, use "Esqueceu sua senha?".

iOS: exige o plugin `@react-native-google-signin/google-signin` com `iosUrlScheme` no `app.json` (não configurado).
