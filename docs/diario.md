# Diário

## Fase 1: descoberta (31/12/2026)

- **Pedido:** site de link fixo para transmitir jogos aos amigos, sem conta, grátis, com a melhor imagem.
- **Feito:** página de prova no ar, vídeo direto entre duas internets, rascunho com 32 situações aprovado tela por tela.
- **Mudou no caminho:** Cloudflare Realtime saiu por exigir cartão; entrou ponto a ponto. Chave no link virou senha opcional. Área do dono cresceu. Som só sem o Discord.
- **Erros meus:** publiquei uma versão sem a correção porque a edição falhou em silêncio (quebra de linha do Windows); abri janelas de teste por cima do que o dono fazia; medi peso no jogo com carga leve demais.
- **Aprendizado:** conferir preço e cartão antes de tratar um serviço como escolhido. Testar sozinho com jogo falso achou o defeito da resolução que o teste com o amigo só insinuou.
- **Em aberto:** som da janela de um jogo; 10 minutos com um amigo a 12 Mbps; ajudante de som ligado à página.

## Fase 2: design (31/12/2026)

- **Identidade:** o dono escolheu a B de primeira. Eu recomendava a A.
- **Aprendizado:** desenhar com nomes reais do grupo desde o começo; "Duda" e "Kaio" escondiam o problema.
- **Feito:** todas as telas escolhidas entre 3 variações e protótipo navegável aprovado ("adorei tudo").
- **Erros meus:** o visualizador cresceu por rodada e confundiu o dono; reorganizado por tela. Os controles só sumiam se o mouse mexesse. A lista falsa de janelas com "Meu jogo" pareceu coisa do site.
- **Aprendizado:** uma aba por tela desde o começo; conferir o desenho em janela baixa (notebook), não só na caixa fixa.

## Fase 3: preparação (31/12/2026)

- **Feito:** `CLAUDE.md`, agentes, loop testado em cada status, `npm run check` e critérios por fase.
- **Achado:** o endereço `pages.dev` não casa direto com o Worker da prova; conferir na fase 4.

## Fase 4: viabilidade (31/12/2026)

- **Feito:** som do ajudante chegando à página e ao WebRTC sem a voz; Pages ligado a um Durable Object, local.
- **Achado:** o Chrome pede permissão para o site falar com um programa no PC.
- **Aprendizado:** medir tons em frequência que música não usa; o primeiro teste confundiu outro som do PC com vazamento.
- **Em aberto:** som da janela de um jogo; 10 minutos com um amigo a 12 Mbps.

## Fase 5, fase 1 do app: sala de verdade (01/01/2027)

- **Feito:** sala com até 10, várias transmissões lado a lado, celular só assistindo, demo com quatro pessoas. Nada publicado.
- **Achado:** o `cliente` pegou o "Transmitir" sumindo em janela de 640 px e os bonecos cobrindo o texto; quem construiu tinha conferido os prints.
- **Revisão:** `/security-review` e modelo de outra empresa sem achados.
- **Em aberto:** itens de `depois.md`; servidor local das provas falhou ao subir duas vezes.

## Fase 5, fase 2 do app: publicação antecipada (01/01/2027)

- **Feito:** site no ar a pedido do dono, som de aba, ajudante ligado à transmissão, volume de 0 a 200%. Usado pelos amigos.
- **Erros meus:** disse que o ajudante já tirava o eco sem ver que o site não o usava; publiquei o controle de volume sem clicar nele com o mouse, e o clique não chegava.
- **Achado:** a falha na prova do Discord era do programa de prova, que deixava o processo filho morrer.
- **Aprendizado:** antes de dizer que funciona, testar pelo caminho que a pessoa usa.
