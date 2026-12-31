# Fontes

## Cloudflare Realtime SFU (essencial): NÃO PROVADO

Documentação lida em 31/12/2026: [limites](https://developers.cloudflare.com/realtime/sfu/limits/), [preço](https://developers.cloudflare.com/realtime/sfu/platform/pricing/), [conexão](https://developers.cloudflare.com/realtime/sfu/get-started/connection-patterns/).

- 1.000 GB/mês grátis de saída, somados com TURN. Depois, US$ 0,05/GB. Enviar para a Cloudflare é grátis, mesmo sem ninguém assistindo.
- **Exige cartão** para ativar (visto pelo dono em 31/12/2026: US$ 0 por mês, autoriza cobrar o que passar da cota até cancelar). O alerta de orçamento só manda e-mail, não corta.
- Alternativas sem cobrança: ponto a ponto (sem cartão nem cota, mas quem transmite envia uma cópia por espectador) e LiveKit Cloud (50 GB por mês, umas 3,5 horas com 4 assistindo).
- Codecs aceitos: H.264, H.265, VP8, VP9, AV1; áudio Opus.
- 50 chamadas por segundo por sessão. Track sem pacotes por 30 s é descartada.
- Não vem: nome de sala, presença, limite de gente e contagem de banda. Tudo isso é nosso.

## Durable Objects no plano grátis (hospedagem, provado na construção)

- Só com SQLite. 100 mil requisições por dia; 20 mensagens de WebSocket recebidas contam como 1.
- Usar a API de hibernação do WebSocket para não gastar tempo ligado.

## Captura no navegador (essencial)

- Som só da janela: a MDN diz que o Chrome aceita `windowAudio` `exclude` e `system`, mas não `window`. Falta testar no Chrome 159.
- Codificadores no PC do dono (RX 6600, Chrome 159 sem janela, imagem sintética 1080p60 a 8 Mbps, sem jogo aberto): H.264 e H.265 aparecem como eficientes; AV1 e VP9, não. Os quatro fizeram cerca de 57 fps em 1080p.
