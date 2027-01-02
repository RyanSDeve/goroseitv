STATUS: ESPERANDO_DONO

# Estado

- **Ideia:** um site para eu e meus amigos transmitirmos a tela dos nossos jogos: um link fixo, um clique e está no ar, sem conta e sem criar sala. A voz continua no Discord. Tem que ser grátis e com a melhor qualidade possível.
- **Fase:** 5 (Construção). Fase 1 do app (sala de verdade) fechada em 01/01/2027, usada e aprovada pelo dono.
- **Próximo passo:** o dono avisa que fechou o LoL e o cliente (pediu para parar a espera automática); então `npm run provas` (o bloco 8 está escrito, mas o ajudante nunca foi executado: 41 provas puladas pela trava); depois o bloco 9 (um `construtor` por vez), depois 3 (design, dono escolhe), 11, 12 e 13. Blocos 4 a 7 feitos, com `npm run provas` 124/124 em 01/01/2027; houve falha intermitente em `volta` (60 s, 1 em 6) e em `telas` noar-so (1 vez). Bloco 1 feito menos duas medições com o PC livre: `node sonda/lol/prova-recorte.mjs` (15 min) e `node sonda/lol/prova-frente.mjs` (1,5 min, repetir em 125%). Blocos 2 e 10 parados (ver "Depende do dono").
- **Áreas críticas revisadas até:** 50629cc (`/security-review` sem achados; revisão externa dispensada pelo dono). Antes de entregar o ajudante a alguém, o projeto `goroseitv` no Pages precisa estar registrado: o `.exe` confia nesse endereço. O ajudante ainda não está ligado à interface.

## No ar

- 01/01/2027: https://goroseitv.pages.dev publicado do commit 50629cc (`wrangler deploy -c wrangler.sala.jsonc`, depois `wrangler pages deploy dist/site --project-name goroseitv --branch main`). Sem senha. Depois: som de aba e ajudante ligado à transmissão, republicados. Ajudante instalado no PC do dono com o ok dele (substitui o "não instalar" de baixo). Provas do ajudante 43/43; falta rodar `npm run provas` inteiro depois da ligação e fazer o push. Dono testa o som do Stremio.

## Blocos

- [ ] Vídeo passando entre dois PCs em internets diferentes, com jogo, 10 min
- [ ] Som só da janela de um jogo real, pelo ajudante (provado em janela de prova)

## Decisões

- Dono, 01/01/2027: **publicar agora** ("publica ai"), antes de terminar as fases 2 e 3. Substitui o "não publicar ainda" abaixo.
- Dono, 01/01/2027: **pular a revisão externa** desta publicação; segue a `/security-review`.
- Dono, 01/01/2027: **não publicar ainda**; primeiro terminar as fases 2 e 3. Sem teste com amigo na sonda: o dos 10 min passa a ser no goroseitv publicado.
- Dono, 01/01/2027: ao fim das fases, escrever um `.md` de apresentação do goroseitv (confirmar então para quem).
- **Modo LoL**, escolha do dono em 31/12/2026 (`RN-21`). Provar no começo da fase 2 do app, antes de construir: recorte sem pesar no jogo, janelas e processos reais do cliente e da partida, som dos dois. Desenhar a tela de espera e onde se liga o modo.
- Hospedagem: Pages, com o Durable Object num Worker à parte (`fontes.md`).
- Dono, 31/12/2026: o som é sempre o do que se transmite (`RN-06`). O ajudante serve também para janela; a tela de Som vale nos dois casos. Os 10 min com o amigo ficam para depois.

- Nome do site final: `goroseitv.pages.dev`, escolha do dono. Parecia livre em 31/12/2026. Registrar só depois da prova com o amigo.
- Ponto a ponto, escolha final do dono em 31/12/2026: sem cota e sem cobrança. A versão com Cloudflare Realtime está no histórico do git.
- Senha volta a começar desligada, como o dono pediu: sem cota, não há risco de cobrança.
- Chave no link sai; entra senha opcional controlada pelo dono (`RN-07` a `RN-10`).
- Testar H.264 e H.265 também em Brave, Opera e celular.
- `PLANO-TELA.md` é material de entrada; valem as fases da skill.
- A sonda usa um Durable Object só para o amigo não trocar de link a cada teste e para juntar as medições dos dois lados.

- Repositório público, escolha do dono. Ficam fora dele: capturas de referência, endereço da sonda (está em `sonda/.dev.vars`) e e-mail pessoal (commits com o `noreply`).

## Depende do dono

- 10 min com um amigo a 12 Mbps, quando der
- Abrir ticket na Riot sobre o Modo LoL (01/01/2027). O bloco 2 só roda depois da resposta e de um novo ok do dono.
- Enquanto isso (dono, 01/01/2027): adiantar o resto sem nada que possa punir a conta. Ficam parados os blocos 2 e 10; não instalar o ajudante neste PC nem rodar prova com o LoL aberto.
