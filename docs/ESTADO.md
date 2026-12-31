STATUS: ESPERANDO_DONO

# Estado

- **Ideia:** um site para eu e meus amigos transmitirmos a tela dos nossos jogos: um link fixo, um clique e está no ar, sem conta e sem criar sala. A voz continua no Discord. Tem que ser grátis e com a melhor qualidade possível.
- **Fase:** 1 (Descoberta). A prova do vídeo vem antes de qualquer desenho, por ordem do dono.
- **Próximo passo:** com o ok do dono, `npx wrangler login`, `wrangler deploy` e `wrangler secret put SONDA_KEY` em `sonda/`. Depois, 10 min de jogo transmitindo para 1 amigo e para 2 ou mais, em H264 e H265; ler com `npm run resumo -- <endereço>`. Se a imagem não prestar, parar e avisar.

## Blocos

- [x] Página de prova ponto a ponto em `sonda/` (descartável), testada neste PC com até 4 espectadores
- [ ] Vídeo passando entre dois PCs em internets diferentes, com jogo, 10 min
- [ ] Som: só da janela e do sistema com a voz do Discord em outro dispositivo

## Decisões

- Ponto a ponto, escolha final do dono em 31/12/2026: sem cota e sem cobrança. A versão com Cloudflare Realtime está no histórico do git (`042f357`).
- Senha volta a começar desligada, como o dono pediu: sem cota, não há risco de cobrança.
- O formulário r1 não deixou nada vago: sem rodada 2. O que foi assumido está no `PROJETO.md`.
- Chave no link sai; entra senha opcional controlada pelo dono (`RN-07` a `RN-10`).
- Testar H.264 e H.265 também em Brave, Opera e celular.
- `PLANO-TELA.md` é material de entrada; valem as fases da skill.
- E-mail do git neste repo: o pessoal, igual ao goroseigg.
- A sonda usa um Durable Object só para o amigo não trocar de link a cada teste e para juntar as medições dos dois lados.

## Depende do dono

- Ok para publicar a sonda e um amigo disponível por uns 30 min
