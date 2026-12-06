# Painel Proova AI

Painel interno (admin, growth, avançado e suporte) em `painel.useproovaai.com.br`. Só para a equipe.

## Como funciona o acesso
1. A pessoa entra em `/login` (e-mail e senha ou Google) com a conta que já tem no Proova AI.
2. O servidor (`/api/session`) confere: o login é válido, o e-mail está em `ALLOWED_EMAILS` **e** o usuário tem `isAdmin: true` no Firestore.
3. Se passar, emite um cookie assinado (12 h). O `middleware` exige esse cookie em todas as rotas e confere de novo a lista.
4. Os dados continuam protegidos pelas regras do Firestore (`isAdmin`), que são as mesmas do projeto principal.

Para dar acesso: `isAdmin: true` no usuário + e-mail em `ALLOWED_EMAILS`. Para tirar: remova o e-mail da lista e faça redeploy.

## Configuração (uma vez)
1. **Vercel**: importar este repositório como novo projeto; Framework Next.js.
2. **Variáveis de ambiente**: ver `.env.example` (`ALLOWED_EMAILS`, `SESSION_SECRET`, `FIREBASE_SERVICE_ACCOUNT` e, se quiser, Resend e VAPID).
3. **Domínio**: adicionar `painel.useproovaai.com.br` no projeto da Vercel e criar o CNAME no DNS conforme a Vercel indicar.
4. **Firebase Console → Authentication → Settings → Authorized domains**: adicionar `painel.useproovaai.com.br` (sem isso o login com Google/e-mail não funciona).
5. Opcional, para push de suporte: usar a mesma `NEXT_PUBLIC_FIREBASE_VAPID_KEY` do projeto principal.

## Desenvolvimento
`npm install && npm run dev` (porta 9003). Precisa de `.env.local` com as variáveis acima.
