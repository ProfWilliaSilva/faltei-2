# Faltei 2.0 — interface inicial

## Arquivos
- `index.html`: tela de login administrativo.
- `app.js`: autenticação Supabase e validação do perfil admin.
- `painel.html`: painel administrativo inicial protegido por sessão.
- `styles.css`: identidade visual responsiva.

## Configuração obrigatória
1. No Supabase, abra Project Settings → API Keys.
2. Copie a chave **Publishable** (`sb_publishable_...`).
3. Substitua `COLE_AQUI_SUA_SUPABASE_PUBLISHABLE_KEY` em `app.js` e `painel.html`.
4. Nunca use `sb_secret_...` ou `service_role` no frontend.

A URL do projeto já está configurada como:
`https://kdaesgzbshbriuirtuvw.supabase.co`

## Configurar Supabase Auth
Em Authentication → URL Configuration:
- Site URL: endereço do GitHub Pages, depois de publicar.
- Redirect URLs: inclua o endereço do GitHub Pages e o caminho de redefinição de senha.

## Publicar no GitHub Pages
1. Crie um repositório GitHub, por exemplo `faltei-2`.
2. Envie os quatro arquivos para a raiz do repositório.
3. Abra Settings → Pages.
4. Em Build and deployment, selecione Deploy from a branch.
5. Selecione `main` e `/ (root)`, depois Save.
6. Aguarde a URL do site ser disponibilizada.

## Importante
Esta é a primeira etapa: login administrativo e painel inicial. As telas de cadastro ainda serão conectadas às Edge Functions. A chave Publishable é apropriada para frontend quando RLS está corretamente configurado. Nunca publique chaves secretas.
