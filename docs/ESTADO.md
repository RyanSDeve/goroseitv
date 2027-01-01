STATUS: TRABALHANDO

# Estado

- **Ideia:** um site para eu e meus amigos transmitirmos a tela dos nossos jogos: um link fixo, um clique e está no ar, sem conta e sem criar sala. A voz continua no Discord. Tem que ser grátis e com a melhor qualidade possível.
- **Fase:** 5 (Construção). Fase 1 do app (sala de verdade) fechada em 01/01/2027, usada e aprovada pelo dono.
- **Próximo passo:** fechar o bloco 5 de `docs/fases/fase-2.md` com o LoL fechado (`npm run provas` e commitar `provas/volta.prova.ts`, que nunca passou da preparação), depois as telas (6.3, 7.3, 9.2, 9.3) e o resto. 4 feito; 6.1, 6.2, 7.1, 7.2, 9.1 e as regras de qualidade, ouvir e parada só com testes de lógica, nada visto no navegador (9.1 ainda não ligado ao app; `telas.prova.ts` linha 81, "Sem som", deve falhar). Bloco 1 feito menos duas medições com o PC livre: `node sonda/lol/prova-recorte.mjs` (15 min) e `node sonda/lol/prova-frente.mjs` (1,5 min, repetir em 125%). Blocos 2 e 10 parados (ver "Depende do dono").
- **Áreas críticas revisadas até:** c2fc771 (`/security-review` e modelo de outra empresa, sem achados).

## Blocos

- [ ] Vídeo passando entre dois PCs em internets diferentes, com jogo, 10 min
- [ ] Som só da janela de um jogo real, pelo ajudante (provado em janela de prova)

## Decisões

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
