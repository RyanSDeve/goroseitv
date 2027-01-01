# Fontes

## Vídeo ponto a ponto (essencial): conexão provada entre duas internets; qualidade por 10 min, ainda não

- 31/12/2026, dentro do mesmo PC, imagem sintética 1080p a 8 Mbps, sem jogo: 1 espectador em H.264 deu 56 fps; 4 deram cerca de 53, sem perda. A fonte gerava 51 a 56 fps.
- H.265: com 1 espectador, 58 fps em 1080p. Com 4 abas no mesmo PC, os espectadores receberam os dados e decodificaram 0 quadros; causa não confirmada. O app precisa detectar isso e trocar para H.264.
- Quem não recebe H.265 caiu sozinho para H.264, nesse teste em 720p.
- Entrar no meio, sair, voltar e o transmissor fechar a aba: funcionou.
- 31/12/2026, dois PCs em internets diferentes, janela do jogo, H.264 a 8 Mbps, cerca de 1 min 15 s em duas conexões: conexão direta de primeira, 0 pacotes perdidos em 65 mil, ida e volta de 23 ms, imagem em cerca de 1 s, codificação por hardware (AMD) em 12 ms por quadro.
  - Com a captura perto de 60 fps, o amigo recebeu de 47 a 63 fps, quase sempre com o bitrate no teto de 8. Hipótese, não confirmada: falta bitrate. Testar 12 e 20.
  - Por cerca de 15 s a captura caiu a 1 ou 2 fps, com 8 Mbps saindo mesmo assim. Causa não confirmada (janela parada, minimizada ou sem foco).
  - A espera no espectador variou de 5 a 385 ms.
  - Veio sem som, com a opção "só da janela".
  - O amigo não recebe H.265, então o teste foi todo em H.264. Perfil Baseline, não High.
  - Ele transmitiu de volta por uns segundos: 30 fps, 512x288, sem codificador eficiente. Só prova que conecta no sentido contrário.
- 31/12/2026, sozinho, jogo falso em WebGL com imagem difícil, tudo no PC do dono:
  - Janela do jogo minimizada: captura cai a 1 fps e a saída continua em 6 Mbps, igual ao teste com o amigo. Sem foco, mas aberta, segue normal.
  - `maintain-framerate` derrubou a imagem para 840x524 e ela não voltou nem a 20 Mbps. `maintain-resolution` manteve 1680x1050: a 12 Mbps, de 53 a 60 fps; a 5 Mbps, de 44 a 51.
  - Teto de 20 Mbps leva uns 25 s para ser atingido.
  - Placa no limite (jogo a 50 fps): transmitir levou o jogo a 44-46 fps, igual com 1, 2 ou 4 pessoas. O vídeo enviado caiu para 15 a 28 fps, com até 89 ms por quadro. Parte da perda é da própria imagem de teste.
  - Som ao escolher a janela: não veio, mas a escolha foi automática, sem marcar a caixa. Não conclui.
- 31/12/2026, celular do dono no 4G, 5 Mbps, 60 s em duas conexões: conectou direto. 47 fps na mediana, ida e volta de 50 a 200 ms, uns 16 s travados no total. O que foi transmitido era uma **aba do Chrome**, com som só da aba. Não prova o som de janela de jogo.
- 31/12/2026, som sem o Discord (`sonda/som/som.cs`, Windows Process Loopback): dois tons em processos diferentes. Excluindo o da "voz", ela caiu de -47 para -92 dB e o "jogo" ficou em -45. Programa de 9 KB. Falta provar a ligação com a página e com o Discord real.
- O amigo do primeiro teste usa Firefox: assiste em H.264.
- Não vem: garantia de conexão em toda rede, porque não há servidor de repasse.

## Ajudante de som ligado à página (opcional): ponte provada em 31/12/2026, fica na primeira versão

- `sonda/som/ajudante.cs` manda o som do PC, menos um processo, por WebSocket em `127.0.0.1` (PCM 48 kHz estéreo, cerca de 192 KB/s) e só aceita a origem do site. `sonda/som/prova-ponte.mjs` testa com Chrome 159 sem janela, na página https da sonda, sem alterá-la.
- Na página, um AudioWorklet vira faixa de áudio e atravessa o WebRTC (Opus estéreo, 128 kbps). Tom do "jogo": -61 dB. Tom da "voz" excluída: -97 dB, igual ao fundo; sem excluir, -61.
- Fila de 40 ms por 20 s, sem cortes nem buracos. Quando o começo acumula, descartar até 50 ms.
- **O Chrome pede permissão** ("acessar apps neste dispositivo"), uma vez por site: sem ela a ligação é barrada. A tela de Som precisa avisar. O teste concedeu a permissão por automação; o aviso em si não foi visto.
- Só a janela (`prova-janela.mjs`, 31/12/2026): o Chrome 159 dá à página o número da janela escolhida (rótulo `window:<número>:0`); o ajudante acha o processo e manda só o som dele. Com duas janelas de prova, a escolhida ficou em -61 dB e a outra em -148. Escolha automática, sem jogo real. O rótulo não é documentado: se mudar, a transmissão sai sem som.
- Falta: um jogo real, excluir o Discord de verdade (vários processos: excluir o principal), abrir o ajudante junto com o Windows e testar a permissão no Brave e no Opera.

## Modo LoL (essencial para a RN-21): mecanismo provado em 01/01/2027; fps e trocas de janela, ainda não

Provas em `sonda/lol/`, sem jogo real. Monitor de 1680x1050, escala 100%, placa AMD.

- **Recorte** (`prova-recorte.mjs --sem-janela`): `VideoFrame` com `visibleRect` num Worker, trocando o retângulo entre 1280x720 e o quadro inteiro, sem nova oferta (1 no total). Com fonte inventada 1080p: 370 quadros vigiados, 0 com imagem de fora; 58 a 59 fps recebidos no recorte (B), 56 direto (A), 52 no canvas (C), página à vista e sem jogo. Com a tela real, Chrome sem janela: H.264 por hardware (`AMDh264Encoder`), 10 a 13 ms por quadro, tamanhos certos. A tela parada entrega cerca de 1 fps, porque a captura só manda o que muda.
- `MediaStreamTrackProcessor` e `MediaStreamTrackGenerator` são criados na página; o Worker recebe os fluxos.
- **Falta:** fps do jogo e da captura com o jogo falso na tela e a página coberta (PC livre, cerca de 15 min).
- **Janela da frente** (`prova-frente.mjs --sem-janela`): perguntar a cada 16 ms custa 0,62% de um núcleo (0,05% do processador), volta média de 15,8 ms, maior de 33 ms. Sem a Riot na frente, o modo observar grava só `outra` e os processos da Riot. `RiotClientServices.exe` e `RiotClientCrashHandler.exe` podem estar abertos sem o jogo.
- Rótulo da tela no Chrome 159: `screen:0:0`, com um monitor só (no Windows: índice de dispositivo 0). Não dá para concluir como ligar o número ao monitor quando há dois.
- **Falta:** demora para perceber a troca, retângulo, Alt+Tab, menu Iniciar, Win+Tab, janela e aviso por cima (PC livre, cerca de 1 min), e o mesmo em 125%.
- **Som** (`prova-som.mjs`, tons inaudíveis de 20,5 a 21,5 kHz): uma captura "incluir a árvore do pai" pega o filho aberto depois dela começar (os dois em -35 dB; outro programa em -122). O filho continua na captura depois que o pai fecha. Trocar de processo capturado, desligando uma e ligando outra: buraco de 46 ms (10 trocas, mediana e maior).
- **Não provado:** se `League of Legends.exe` nasce na árvore do cliente. Se nascer, uma captura serve; se não, duas somadas. Fica para o bloco 2.

## Hospedagem em goroseitv.pages.dev: arranjo provado localmente em 31/12/2026

- O Pages não define Durable Object: ele fica num Worker à parte, ligado ao Pages por `script_name` ([documentação](https://developers.cloudflare.com/pages/functions/bindings/)). Com `wrangler dev` e `wrangler pages dev`, um WebSocket foi e voltou pelo Pages. Na Cloudflare, não publicado ainda.
- A Cloudflare recomenda Workers para projetos novos, mas o Pages segue disponível. Fica o Pages: o endereço `workers.dev` leva o nome da conta.
- Conta e acesso: os mesmos da sonda, já ligados no wrangler. Nenhuma chave nova. Custo: zero.
- Sem fonte de dados externa: não há amostra para gravar em `fixtures/`.

## Cloudflare Realtime SFU: DESCARTADO pelo dono (cartão e cota)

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

## Internet do dono (medida em 31/12/2026)

- Upload de 90 Mbps, no teto da placa de rede, que está ligada a 100 Mbps. A internet pode ser mais rápida que isso.
- Os 5 primeiros saltos são privados: provável CGNAT, ou seja, sem receber conexão de fora em IPv4. Tem IPv6. O roteador não respondeu a UPnP. Não confirmado.

## Alternativas à Cloudflare sem cartão

- **Ponto a ponto:** sem cota nem servidor de vídeo. Codifica e envia uma cópia por espectador. Sem TURN, algumas redes não conectam.
- **Celular do dono como repetidor:** recebe uma cópia e repassa, então codifica uma vez só. Usa o upload da casa dele em toda transmissão e precisa ficar sempre ligado. Não testado.
- **Oracle Always Free:** 10 TB por mês, mas pede cartão e não aceita virtual nem pré-pago. Pode faltar vaga, e máquina ociosa pode ser retomada.
