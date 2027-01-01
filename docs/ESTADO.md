STATUS: ESPERANDO_DONO

# Estado

- **Ideia:** um site para eu e meus amigos transmitirmos a tela dos nossos jogos: um link fixo, um clique e está no ar, sem conta e sem criar sala. A voz continua no Discord. Tem que ser grátis e com a melhor qualidade possível.
- **Fase:** 3 (Preparação). Design aprovado pelo dono em 31/12/2026.
- **Próximo passo:** saber se o dono quer GitHub (privado), anotar a resposta no `CLAUDE.md` e fechar a fase 3. Depois, fase 4 (Viabilidade). Telas em `design/telas.md`, visual em `design/DESIGN.md`, protótipo em `design/prototipo.html` (https://claude.ai/artifact/Atz9uyf4mGSsKy7EQ7xgPn). A sonda segue no ar em (endereço fora do git) (chave em `sonda/.dev.vars`); apagar com `npx wrangler delete` no fim da prova, com ok do dono.

## Blocos

- [x] Página de prova ponto a ponto em `sonda/` (descartável), testada neste PC com até 4 espectadores
- [x] Conexão direta entre dois PCs em internets diferentes (1 min 15 s, sem perda)
- [ ] Vídeo passando entre dois PCs em internets diferentes, com jogo, 10 min
- [x] Teste sozinho com jogo falso: resolução corrigida, minimizar explicado
- [x] Celular do dono no 4G, transmitindo uma aba
- [x] Tirar só o Discord do som: provado com dois tons
- [x] Design: telas e protótipo aprovados
- [ ] Som da **janela de um jogo**: vem? Vaza outro programa? Se vier só o do jogo, o ajudante fica só para tela inteira; a MDN diz que não vem separado.

## Decisões

- Base montada em TypeScript, sem framework, com Vitest, Biome e dependency-cruiser (`npm run check`). Vite entra com a primeira tela.
- Para a fase 4 conferir: endereço `pages.dev` pede Cloudflare Pages, e o Durable Object teria de ficar num Worker à parte, ligado ao Pages. Não verificado.

- Nome do site final: `goroseitv.pages.dev`, escolha do dono. Parecia livre em 31/12/2026. Registrar só depois da prova com o amigo.
- Ponto a ponto, escolha final do dono em 31/12/2026: sem cota e sem cobrança. A versão com Cloudflare Realtime está no histórico do git (`042f357`).
- Senha volta a começar desligada, como o dono pediu: sem cota, não há risco de cobrança.
- O formulário r1 não deixou nada vago: sem rodada 2. O que foi assumido está no `PROJETO.md`.
- Chave no link sai; entra senha opcional controlada pelo dono (`RN-07` a `RN-10`).
- Testar H.264 e H.265 também em Brave, Opera e celular.
- `PLANO-TELA.md` é material de entrada; valem as fases da skill.
- E-mail do git neste repo: o pessoal, igual ao goroseigg.
- A sonda usa um Durable Object só para o amigo não trocar de link a cada teste e para juntar as medições dos dois lados.

## Depende do dono

- Dizer se quer o repositório no GitHub

- Testar o som com a janela de um jogo
- 10 min com um amigo a 12 Mbps, quando der
