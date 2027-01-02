STATUS: ESPERANDO_DONO

# Estado

- **Ideia:** um site para eu e meus amigos transmitirmos a tela dos nossos jogos: um link fixo, um clique e está no ar, sem conta e sem criar sala. A voz continua no Discord. Tem que ser grátis e com a melhor qualidade possível.
- **Fase:** 5 (Construção), fase 2 do app (`docs/fases/fase-2.md`), **já publicada em parte**. Fase 1 fechada e aprovada em 01/01/2027.
- **Próximo passo:** na ordem, em "Continuar daqui".
- **Áreas críticas revisadas até:** a850177. Desde 50629cc não mudou sala, volta de quem cai nem o programa do ajudante; só o cliente que pede o som (`som tela` ou `som janela N`). Sem achados.
- **Provas (02/01/2027):** `check` verde e 165 de 167 provas. Falharam CPU do ajudante (2,7%, limite 2%) e a volta da banda depois de apertar (16,4 de 19,1 Mbps em 60 s). Uma vez cada; falta repetir as duas.

## Continuar daqui

Ler antes: `CLAUDE.md` e `docs/operacao.md` (endereço, publicar, voltar).

1. Confirmar com o dono que não está transmitindo nem com o LoL aberto, e rodar `npm run provas` inteiro (uns 12 min). Não rodou depois da ligação do ajudante, do som de aba nem do volume.
2. Push: rodar `segredos.mjs` antes, nunca forçado. Há mais de 40 commits só neste PC.
3. Revisar as áreas críticas mudadas desde 50629cc.
4. O que falta da fase 2: tela de oferta e instalação do ajudante (hoje o site não tem botão de baixar), telas que faltam em `design/` (o dono escolhe), depois blocos 11, 12 e 13.
5. Depois, fase 3: senha e área do dono. Nada disso existe; quem tem o link entra.

## Como está (01/01/2027)

- No ar: https://goroseitv.pages.dev, usado pelo dono com os amigos por 2h30 ou mais, com o app do Stremio.
- Som: aba do Chrome usa o som do navegador; janela e tela usam o ajudante (`src/app/som/ligacao-do-som.ts`). Tela inteira exclui o Discord.
- Quem assiste tem volume de 0 a 200% (`src/app/amplificador.ts`).
- Ajudante instalado no PC do dono, abre com o Windows.
- Sonda fora do ar (`workers_dev: false`), projeto não apagado.
- Sem registro de uso ou de erros. O painel mostrava 29 erros em 1,48 mil pedidos da sala, causa não investigada.

## Blocos

- [ ] Vídeo passando entre dois PCs em internets diferentes, com jogo, 10 min
- [ ] Som só da janela de um jogo real, pelo ajudante (provado em janela de prova)

## Decisões

- Dono, 01/01/2027: **publicar agora** ("publica ai"), antes de terminar as fases 2 e 3. Substitui o "não publicar ainda" abaixo.
- Dono, 01/01/2027: **pular a revisão externa** desta publicação; segue a `/security-review`.
- Dono, 01/01/2027: ao fim das fases, escrever um `.md` de apresentação do goroseitv (confirmar então para quem).
- **Modo LoL**, escolha do dono em 31/12/2026 (`RN-21`). Provar no começo da fase 2 do app, antes de construir: recorte sem pesar no jogo, janelas e processos reais do cliente e da partida, som dos dois. Desenhar a tela de espera e onde se liga o modo.
- Hospedagem: Pages, com o Durable Object num Worker à parte (`fontes.md`).
- Dono, 31/12/2026: o som é sempre o do que se transmite (`RN-06`). O ajudante serve também para janela; a tela de Som vale nos dois casos. Os 10 min com o amigo ficam para depois.

- Nome do site final: `goroseitv.pages.dev`, escolha do dono. Registrado em 01/01/2027.
- Ponto a ponto, escolha final do dono em 31/12/2026: sem cota e sem cobrança. A versão com Cloudflare Realtime está no histórico do git.
- Senha volta a começar desligada, como o dono pediu: sem cota, não há risco de cobrança.
- Chave no link sai; entra senha opcional controlada pelo dono (`RN-07` a `RN-10`).
- Testar H.264 e H.265 também em Brave, Opera e celular.
- `PLANO-TELA.md` é material de entrada; valem as fases da skill.

- Repositório público, escolha do dono. Ficam fora dele: capturas de referência, endereço da sonda (está em `sonda/.dev.vars`) e e-mail pessoal (commits com o `noreply`).

## Depende do dono

- 10 min com um amigo a 12 Mbps, quando der
- Abrir ticket na Riot sobre o Modo LoL (01/01/2027). O bloco 2 só roda depois da resposta e de um novo ok do dono.
- Enquanto isso (dono, 01/01/2027): adiantar o resto sem nada que possa punir a conta. Ficam parados os blocos 2 e 10; não rodar prova com o LoL aberto. A parte de não instalar o ajudante neste PC foi revogada pelo dono em 01/01/2027; antes de jogar LoL, sair dele pelo ícone.
