STATUS: ESPERANDO_DONO

# Estado

- **Ideia:** um site para eu e meus amigos transmitirmos a tela dos nossos jogos: um link fixo, um clique e está no ar, sem conta e sem criar sala. A voz continua no Discord. Tem que ser grátis e com a melhor qualidade possível.
- **Fase:** 5 (Construção). Fase 4 fechada em 31/12/2026.
- **Próximo passo:** começar a fase 5 (Construção), em conversa nova, pela "Fase 1: sala de verdade" do `PROJETO.md`. Telas em `design/telas.md`, visual em `design/DESIGN.md`, protótipo em `design/prototipo.html` (https://claude.ai/artifact/Atz9uyf4mGSsKy7EQ7xgPn). A sonda segue no ar em (endereço fora do git) (chave em `sonda/.dev.vars`); apagar com `npx wrangler delete` no fim da prova, com ok do dono.

## Blocos

- [x] Página de prova ponto a ponto em `sonda/` (descartável), testada neste PC com até 4 espectadores
- [x] Conexão direta entre dois PCs em internets diferentes (1 min 15 s, sem perda)
- [ ] Vídeo passando entre dois PCs em internets diferentes, com jogo, 10 min
- [x] Teste sozinho com jogo falso: resolução corrigida, minimizar explicado
- [x] Celular do dono no 4G, transmitindo uma aba
- [x] Tirar só o Discord do som: provado com dois tons
- [x] Design: telas e protótipo aprovados
- [x] Ponte ajudante → página → WebRTC, com a voz de fora
- [x] Pages + Durable Object em Worker à parte, local
- [x] Som só da janela escolhida, pelo ajudante, em janela de prova (jogo real: testar no app)

## Decisões

- Base montada em TypeScript, sem framework, com Vitest, Biome e dependency-cruiser (`npm run check`). Vite entra com a primeira tela.
- Hospedagem: Pages, com o Durable Object num Worker à parte (`fontes.md`).
- Fase 4 fechada sem os dois testes do dono abaixo: não travam a sala (fase 1 do app).
- Dono, 31/12/2026: o som é sempre o do que se transmite (`RN-06`). O ajudante serve também para janela; a tela de Som vale nos dois casos. Os 10 min com o amigo ficam para depois.

- Nome do site final: `goroseitv.pages.dev`, escolha do dono. Parecia livre em 31/12/2026. Registrar só depois da prova com o amigo.
- Ponto a ponto, escolha final do dono em 31/12/2026: sem cota e sem cobrança. A versão com Cloudflare Realtime está no histórico do git.
- Senha volta a começar desligada, como o dono pediu: sem cota, não há risco de cobrança.
- O formulário r1 não deixou nada vago: sem rodada 2. O que foi assumido está no `PROJETO.md`.
- Chave no link sai; entra senha opcional controlada pelo dono (`RN-07` a `RN-10`).
- Testar H.264 e H.265 também em Brave, Opera e celular.
- `PLANO-TELA.md` é material de entrada; valem as fases da skill.
- E-mail do git neste repo: o pessoal, igual ao goroseigg.
- A sonda usa um Durable Object só para o amigo não trocar de link a cada teste e para juntar as medições dos dois lados.

- Repositório público, escolha do dono. Ficam fora dele: capturas de referência, endereço da sonda (está em `sonda/.dev.vars`) e e-mail pessoal (commits com o `noreply`).

## Depende do dono

- **Pedido do dono (31/12/2026): LoL é o jogo mais transmitido; alternar sozinho entre o cliente (menu, fila, seleção) e a partida.** Falta escolher o jeito. Recomendado: "modo LoL" (escolhe a tela inteira uma vez; o ajudante diz onde está a janela do LoL, a página recorta só ela e cobre o resto). Alternativa: tela inteira simples, sem recorte. Escolhido o modo LoL, provar antes de construir: recorte sem pesar no jogo, janelas e processos reais do LoL, som dos dois.
- 10 min com um amigo a 12 Mbps, quando der
