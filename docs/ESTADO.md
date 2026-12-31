STATUS: ESPERANDO_DONO

# Estado

- **Ideia:** um site para eu e meus amigos transmitirmos a tela dos nossos jogos: um link fixo, um clique e está no ar, sem conta e sem criar sala. A voz continua no Discord. Tem que ser grátis e com a melhor qualidade possível.
- **Fase:** 1 (Descoberta). A sonda da Cloudflare vem antes de qualquer desenho, por ordem do dono.
- **Próximo passo:** com `REALTIME_APP_ID` e `REALTIME_APP_SECRET` em `sonda/.dev.vars`, rodar `npm run dev` em `sonda/` e testar com `/?teste#k=<SONDA_KEY>` no Chrome sem janela. Passou: `wrangler deploy` com ok do dono e teste de 10 min com um amigo. Rascunho do `docs/PROJETO.md` já escrito com o formulário.

## Blocos

- [x] Página de prova em `sonda/` (descartável), Worker testado com segredo falso
- [ ] Vídeo passando pelo SFU neste PC
- [ ] Vídeo passando entre dois PCs em internets diferentes, com jogo, 10 min
- [ ] Som: só da janela e do sistema com a voz do Discord em outro dispositivo

## Decisões

- Cloudflare Realtime com cartão, escolha do dono em 31/12/2026. Plano B, sem teste: ramo `plano-b-ponto-a-ponto`.
- Proposto e ainda sem resposta: senha ligada desde o primeiro dia, por causa do cartão.
- O formulário r1 não deixou nada vago: sem rodada 2. O que foi assumido está no `PROJETO.md`.
- Chave no link sai; entra senha opcional controlada pelo dono (`RN-07` a `RN-10`).
- Testar H.264 e H.265 também em Brave, Opera e celular.
- `PLANO-TELA.md` é material de entrada; valem as fases da skill.
- E-mail do git neste repo: o pessoal, igual ao goroseigg.
- A sonda usa um Durable Object só para o amigo não trocar de link a cada teste e para juntar as medições dos dois lados.

## Depende do dono

- App no Realtime SFU e os dois valores em `sonda/.dev.vars`
- Ok para publicar a sonda e um amigo disponível por uns 30 min
