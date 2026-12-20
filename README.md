# Painel Proova AI

Painel interno (admin, growth, avançado e suporte) em `painel.useproovaai.com.br`. Só para a equipe.

## Como funciona o acesso
**Pré-requisito para implantação** — o navegador precisa de uma sessão Firebase Auth na própria origem do painel. O login em outro subdomínio não é compartilhado automaticamente. Este painel não inicia a autenticação. Antes de publicar, garanta um fluxo externo que estabeleça essa sessão na origem do painel para o primeiro acesso e após sair ou revogar a sessão.

1. Em `/login`, a pessoa informa o e-mail da conta conectada. O navegador envia o e-mail e um ID token atualizado.
2. O servidor valida o token e a revogação, confere `ALLOWED_EMAILS` e compara o e-mail com o do token. Só então lê `users/{uid}` pelo UID do token e exige `isAdmin === true`.
3. Se passar, emite um cookie assinado (12 h). O `middleware` exige esse cookie em todas as rotas e confere de novo a lista.
4. Os dados continuam protegidos pelas regras do Firestore (`isAdmin`), que são as mesmas do projeto principal.

Para dar acesso: `isAdmin: true` no usuário + e-mail em `ALLOWED_EMAILS`. Para tirar: remova o e-mail da lista e faça redeploy.

## Configuração (uma vez)
1. **Vercel**: importar este repositório como novo projeto; Framework Next.js.
2. **Variáveis de ambiente**: ver `.env.example` (`ALLOWED_EMAILS`, `SESSION_SECRET`, `FIREBASE_SERVICE_ACCOUNT` e, se quiser, Resend e VAPID).
3. **Domínio**: adicionar `painel.useproovaai.com.br` no projeto da Vercel e criar o CNAME no DNS conforme a Vercel indicar.
4. **Firebase Console → Authentication → Settings → Authorized domains**: adicionar `painel.useproovaai.com.br`.
5. Opcional, para push de suporte: usar a mesma `NEXT_PUBLIC_FIREBASE_VAPID_KEY` do projeto principal.

## Desenvolvimento
`npm install && npm run dev` (porta 9003). Precisa de `.env.local` com as variáveis acima.

## Blog (editor em `/blog`)
Escreva, publique e gerencie os artigos do blog (`blog.useproovaai.com.br`) sem mexer em código: título, texto em Markdown com barra de formatação e prévia ao vivo, escolha de template e **Publicar**.

**Como funciona**
1. O artigo é gravado na coleção `posts` do Firestore do **projeto do blog** (`studio-8475530700-29045`, separado do projeto do app). O formato dos campos está no README do repositório `blog-Proova-AI`.
2. Em seguida o painel chama o *Deploy Hook* da Vercel do blog. O build do blog lê os artigos publicados e gera as páginas (o site continua 100% estático, bom para SEO). A mudança aparece em 1 a 2 minutos.
3. Rascunhos não saem do banco para o site. Despublicar ou excluir remove a página no próximo deploy. O endereço (slug) não muda depois de criado.

**Prévia**: no desktop a prévia fica ao lado do texto com **rolagem própria** (o cabeçalho "Prévia" fica parado e só o artigo rola; a barra de ações não é coberta). No celular ela é uma aba e a página rola normalmente. A prévia **não tem rolagem horizontal**: endereços e palavras longas quebram de linha, e tabelas e blocos de código se ajustam à largura (tabelas com muitas colunas ficam estreitas na prévia).

**Segurança**: as rotas `/api/blog/*` seguem a mesma regra do resto do painel (cookie de sessão + ID token do Firebase + e-mail em `ALLOWED_EMAILS` + `isAdmin`). A escrita no banco do blog só acontece no servidor (Admin SDK); o navegador nunca recebe a chave.

**Configuração (uma vez)** — variáveis de ambiente da Vercel do painel (ver `.env.example`):
1. `BLOG_FIREBASE_SERVICE_ACCOUNT`: Console do Firebase do projeto do blog → Configurações do projeto → Contas de serviço → *Gerar nova chave privada*. Cole o JSON (ou em base64) na variável. **É outro projeto**: se colarem a chave do app principal, o painel recusa e avisa.
2. `BLOG_DEPLOY_HOOK_URL`: Vercel → projeto **do blog** → Settings → Git → *Deploy Hooks* (branch `main`). A URL é secreta.
3. Faça um novo deploy do painel. Sem a variável 2 os artigos são salvos, mas o site só atualiza no próximo deploy do blog (a tela avisa).

**Palavras-chave e SEO**: cada artigo pode ter uma palavra-chave **principal** e até 8 **secundárias** (campos `focusKeyword` e `secondaryKeywords`). O blog usa as duas em `meta keywords`, `article:tag`, no JSON-LD e na lista "Assuntos" ao fim do artigo. O editor mostra uma **análise de SEO** ao vivo (título, descrição, endereço, início do texto, subtítulos, frequência e secundárias) com a pontuação. São só recomendações: nunca impedem salvar nem publicar. Duplicadas são unidas sem diferenciar acentos nem maiúsculas.

**Sem chamada final**: os artigos gerados não têm mais a caixa de CTA (os textos antigos falavam só de clínica); a conversão fica no botão do cabeçalho e na newsletter.

**Templates**: `src/lib/blog-templates.ts` espelha `build/templates.mjs` do repositório do blog (rótulo do selo e sumário). Ao criar um template novo, adicione nos dois.

## Testes
`npm test` roda os testes da lógica do blog (validação, salvar/publicar/despublicar, deploy hook, isolamento entre o projeto do painel e o do blog).

## Tipografia
- **Títulos** (`h1`, `h2`, `h3`, `CardTitle`): **Fraunces**, definida em `src/app/layout.tsx` (`--font-fraunces`) e aplicada a todo `h1`–`h3` em `src/app/globals.css`. **Texto corrido e interface**: **Inter** (`--font-inter`, classe `font-body`).
- **Formato de frase**: títulos só com a primeira letra maiúscula (ex.: "Gestão de avisos", "Fila de atendimento"). Mantêm inicial maiúscula apenas nomes próprios e siglas (Google, WhatsApp, MRR). Não use `uppercase`, `capitalize` nem `font-black` em títulos.
- Rótulos pequenos de indicadores (ex.: "Total de leads") usam Inter (`font-body`), não Fraunces.
- O blog (repositório `blog-Proova-AI`) segue a mesma regra; o editor de artigos lembra isso na dica abaixo do texto.
