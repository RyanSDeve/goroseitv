# Operação

- **Endereço:** https://goroseitv.pages.dev
- **Partes:** site no Pages (`goroseitv`), sala no Worker `goroseitv-sala` (Durable Object). Vídeo e som vão direto entre os PCs.
- **Custo:** plano gratuito da Cloudflare. Passou do limite diário, para; não cobra.
- **Publicar:** `npm run check`, `npm run build`, depois:
  - sala, só se `src/sala/` ou `src/regras/` mudou: `npx wrangler deploy -c wrangler.sala.jsonc`
  - site: `npx wrangler pages deploy dist/site --project-name goroseitv --branch main`
- **Não publicar depois de `npm run dev`** sem refazer o build: ele troca o ajudante pela versão local.
- **Quem está assistindo** precisa recarregar a página para pegar versão nova.
- **Voltar versão:** no painel, em Workers e Pages, escolher a implantação anterior. Ainda não testado.
- **Erros:** painel da Cloudflare, Durable Objects. Não há log guardado.
- **No ar:** commit 5dffdd9 (01/01/2027).
