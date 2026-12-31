STATUS: ESPERANDO_DONO

# Estado

- **Ideia:** um site para eu e meus amigos transmitirmos a tela dos nossos jogos: um link fixo, um clique e está no ar, sem conta e sem criar sala. A voz continua no Discord. Tem que ser grátis e com a melhor qualidade possível.
- **Fase:** 1 (Descoberta). A sonda da Cloudflare vem antes de qualquer desenho, por ordem do dono.
- **Próximo passo:** com `REALTIME_APP_ID` e `REALTIME_APP_SECRET` em `sonda/.dev.vars`, rodar `npm run dev` em `sonda/` e testar com `/?teste#k=<SONDA_KEY>` no Chrome sem janela. Passou: `wrangler deploy` com ok do dono e teste de 10 min com um amigo. Respostas do formulário em `docs/respostas/r1.json` viram `docs/PROJETO.md`.

## Blocos

- [x] Página de prova em `sonda/` (descartável), Worker testado com segredo falso
- [ ] Vídeo passando pelo SFU neste PC
- [ ] Vídeo passando entre dois PCs em internets diferentes, com jogo, 10 min
- [ ] Som: só da janela e do sistema com a voz do Discord em outro dispositivo

## Decisões

- `PLANO-TELA.md` é material de entrada; valem as fases da skill.
- E-mail do git neste repo: o pessoal, igual ao goroseigg.
- A sonda usa um Durable Object só para o amigo não trocar de link a cada teste e para juntar as medições dos dois lados.

## Depende do dono

- App no Realtime SFU e os dois valores em `sonda/.dev.vars`
- Formulário r1
- Ok para publicar a sonda e um amigo disponível por uns 30 min
