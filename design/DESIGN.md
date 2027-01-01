# Design

Identidade escolhida pelo dono em 31/12/2026: **B · Sessão da noite**, em todas as situações. Referência viva: `design/visualizador/` (variação B), também em https://claude.ai/artifact/ADpDUepqVjmqGh7QWbUzmD.

## Ideia

Cinema. O jogo ocupa a tela de ponta a ponta e quase nada fica por cima. O nome de quem transmite é o título do filme. Parente do goroseigg: mesma logo e mesma letra, outra cor.

## Regras

- A imagem do jogo **nunca é cortada**. O que sobra é preto, como no cinema.
- Controles, nomes e miniaturas somem 2,5 s depois que o mouse para, e voltam ao mexer. No toque, um toque mostra. Com foco de teclado dentro deles, não somem.
- Nada de fundo claro, pouco texto, nada que lembre a Twitch (roxo, lista lateral de canais).
- **Nome de qualquer tamanho cabe.** O título encolhe até 28 px e só então termina em reticências, com o nome inteiro no `title`. Nunca empurra nem cobre botão ou miniatura. Toda tela é testada com `LEOAAAAAAAAAAAO`, `xX_NinaGamer_Xx`, 20 letras W, 2 letras e emoji.

## Cores

| Token | Valor | Uso |
| --- | --- | --- |
| `color.bg` | `#0d0506` | fundo; atrás do vídeo, `#060202` |
| `color.surface` | `#2a0d11` | botões, painéis, janelas |
| `color.primary` | `#f23a48` | ação principal, logo, Parar, foco |
| `color.primary-text` | `#1c0205` | texto sobre o vermelho |
| `color.text` | `#fff4f1` | texto |
| `color.telao` | `#e0303e` a `#8f1622` | tela acesa quando ninguém está no ar |

Botão por cima do vídeo: `#0d0506` com 72 a 80% de opacidade. Vermelho é marca, não erro: erro se diz com texto e ícone.

## Tipografia e formas

- Lexend: 400 corpo, 500 botão, 700 destaque, 800 título e logo
- Título do filme 76 px, 52 px lado a lado e no celular, 38 px lado a lado no celular; espaçamento -0.045em. Corpo 16 px, miniatura 14 px
- Raio 10 px em botões e miniaturas; telão 6 px. Sem pílula
- Botões com 48 px de altura, 44 px no celular
- Sem sombra. A profundidade vem da luz do telão e dos degradês sobre o vídeo
- Margem lateral 32 px, 16 a 18 px no celular; vão entre botões 8 px
- Some e aparece em 350 ms; hover em 180 ms; parado com `prefers-reduced-motion`

## Logo

Figuras em `design/visualizador/figuras.png` (transparente, recebe cor por máscara). No topo, em vermelho, antes de "goroseitv". Com ninguém no ar, os cinco ficam em silhueta na plateia, de frente para o telão.

## Decisões

- 31/12/2026, identidade: B, sem mistura com as outras.
- 31/12/2026, nomes: o dono avisou que os amigos usam nomes como "LEOAAAAAAAAAAAO".
- 31/12/2026, entrada: A (Cartaz). O apelido é digitado como título do filme. Atrás, os cinco em vermelho apagado: à direita no PC; no celular, centralizados e todos aparecendo.
- 31/12/2026, sala: A (Tela inteira), em todas as situações. Os controles somem sozinhos depois de 2,5 s, mesmo que o mouse nunca tenha se mexido e mesmo depois de um clique; só o foco de teclado os segura. Escondidos, não recebem clique, e o ponteiro some.
- 31/12/2026, ninguém no ar: B (Telão aceso). O dono adorou a arte e as cores: telão vermelho aceso, os cinco em silhueta na primeira fila e os botões no mesmo canto da sala.
- 31/12/2026, avisos: sala cheia é A (10/10 enorme, os cinco apagados atrás); trancada é o cadeado com o motivo e os cinco apagados; removido é C (carimbo "Removido" sobre os cinco no telão, "Por ordem dos Gorosei").
- 31/12/2026, antes de transmitir: A (no telão), sem dica de janela sem bordas. Ajudante de som: A (aviso grande, os cinco apagados atrás).
- 31/12/2026, você no ar: A (balões). Nada abre no meio da tela: cada caixinha fica em cima do seu botão. Quem assiste aparece só com o mouse (ou foco) no botão; qualidade abre no clique.
- 31/12/2026, área do dono: entrar é A (Cartaz, como a entrada); Agora é A (Créditos: lista única, nomes grandes, abas em cima). Histórico e Segurança seguem essa organização.
- 31/12/2026, histórico e segurança: A. Histórico é a lista por dia; toda confirmação é uma caixa no centro, com a tela escurecida atrás.
- 31/12/2026, navegação: A (apelido no canto). O botão com o apelido abre um balão com Trocar apelido e, só em aparelho cadastrado, Área do dono. Primeira vez do dono: endereço /dono.
