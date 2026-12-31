# Plano: site de transmissão de tela para jogar com os amigos

## Objetivo
Um link fixo, salvo por todo o grupo. Quem quer transmitir abre, clica em **Transmitir** e escolhe a tela. Quem quer assistir só abre o link. A voz continua no Discord.

**Pronto quando:** do clique no link até a transmissão no ar leva menos de 10 segundos, sem conta e sem criar sala.

## Decisões
| Tema | Escolha | Motivo |
|---|---|---|
| Vídeo | WebRTC via Cloudflare Realtime SFU | Quem transmite envia o vídeo uma vez só; a Cloudflare replica para quem assiste |
| Site e API | Cloudflare Worker com arquivos estáticos | Um deploy só, HTTPS e domínio `workers.dev` |
| Estado da sala | Durable Object + WebSocket | Sabe quem está online e quem está transmitindo |
| Front | TypeScript + Vite, sem framework | São só duas telas |
| Login | Nenhum: chave secreta no link | Rápido para o grupo |

Fora do escopo: chat, voz, gravação, contas, lista pública de salas, app mobile.

## Conta de banda
O limite grátis é de 1.000 GB/mês enviados da Cloudflare para quem assiste. Acima disso custa US$ 0,05/GB.

GB por hora = Mbps x 0,45 x número de espectadores

| Qualidade | Mbps | GB/h por espectador | Horas/mês com 4 assistindo |
|---|---|---|---|
| 720p60 | 5 | 2,25 | ~111 |
| 1080p60 (padrão) | 8 | 3,6 | ~69 |
| 1080p60 alta | 12 | 5,4 | ~46 |

São horas somadas de todas as transmissões. Quem transmite precisa de upload real acima do bitrate, com folga (8 Mbps de vídeo pede uns 12 de upload).

## Fluxo
1. O amigo abre `https://SITE/s/<sala>#k=<chave>`. O fragmento `#k` não vai na requisição HTTP.
2. Primeira vez: digita um apelido, salvo no `localStorage`.
3. O front abre o WebSocket e envia a chave na primeira mensagem. O Durable Object valida e devolve o estado da sala e um token de sessão curto.
4. **Transmitir:** `getDisplayMedia` -> `RTCPeerConnection` -> publica as tracks no SFU via Worker -> avisa a sala.
5. **Assistir:** recebe o aviso, puxa as tracks e toca o vídeo.
6. Ao parar, fechar a aba ou cair, a sala remove a transmissão.

Permitir mais de uma transmissão ao mesmo tempo. Cada pessoa só puxa a que escolheu ver, para não gastar banda.

## API do Worker
O segredo da Cloudflare fica **só** no Worker. O navegador nunca o recebe.

- `GET /api/rooms/:room/ws`: WebSocket da sala
- `POST /api/rtc/session`: cria sessão no SFU
- `POST /api/rtc/session/:id/tracks`: publica ou puxa tracks
- `PUT /api/rtc/session/:id/renegotiate`: renegocia o SDP
- `PUT /api/rtc/session/:id/tracks/close`: fecha tracks

Todas as rotas `/api/rtc` exigem o token de sessão. O Worker também confere se a sessão pertence àquele participante e se a track puxada é da mesma sala.

## Qualidade de imagem
- Captura: ideal 1920x1080 a 60 fps, `frameRate: { ideal: 60, max: 60 }`.
- `track.contentHint = "motion"` para jogos; `"detail"` num modo "Texto/código".
- `RTCRtpSender.setParameters`: `maxBitrate` do preset, `maxFramerate: 60`, `degradationPreference: "maintain-framerate"` quando suportado.
- Codec: começar com H.264, que costuma ter encoder por hardware e pesa menos no jogo. Testar VP9/AV1 depois, conferindo o suporte no SFU e nos navegadores do grupo.
- Sem simulcast no MVP: uma camada só, na melhor qualidade.
- Painel de estatísticas (`getStats`): resolução, fps, bitrate, perda, codec e `qualityLimitationReason`.

## Áudio: o ponto que mais vai incomodar
Compartilhar a **tela inteira com áudio do sistema** também captura as vozes do Discord. Os amigos vão ouvir a si mesmos com atraso.

1. No Discord, mandar a saída de voz para um dispositivo diferente da saída padrão do Windows, onde o jogo toca. Testar se elimina o eco.
2. Ao compartilhar só a janela do jogo, testar se o Chrome/Edge oferece áudio da janela. Detectar o que veio pela existência de uma track de áudio, não pelo navegador.
3. Se não der, transmitir sem áudio.

Na captura, desligar `echoCancellation`, `noiseSuppression` e `autoGainControl`. Mostrar aviso claro quando a transmissão estiver sem som.

## Interface
**Sala:** vídeo ocupando quase tudo, lista de quem está transmitindo, botão grande "Transmitir", qualidade, volume, tela cheia e "Copiar link".

**Transmitindo:** prévia pequena e sem som, número de espectadores, estatísticas e botão "Parar".

Erros em português e com a ação: permissão negada, navegador sem suporte, conexão caiu (reconectar sozinho), limite mensal atingido.

O vídeo pode ser impedido de tocar com som automaticamente. Nesse caso, iniciar mudo e mostrar "Ativar som".

## Segurança e custo
- Chave aleatória de pelo menos 128 bits por sala; guardar só o hash.
- Só o dono cria salas, com um segredo de admin.
- Máximo de 10 pessoas por sala.
- Contador mensal **estimado** no Durable Object. Avisar em 700 GB e bloquear novas transmissões em 900 GB. O número oficial é o do painel da Cloudflare.
- Encerrar transmissão sem espectadores depois de 30 minutos.
- Página com `noindex`.

## Ordem sugerida
As fases abaixo são deste plano, não da skill. Não avançar sem passar no critério da fase.

### Fase 0: provar que a imagem presta
Página mínima: um transmite, outro assiste pelo SFU.
- [ ] Dois PCs em **internets diferentes**, com um jogo real aberto
- [ ] 1080p com fps próximo de 60 por 10 minutos
- [ ] Atraso aceitável para o grupo
- [ ] Queda de fps no jogo aceitável
- [ ] Áudio testado nas opções 1 e 2

Se a imagem ficar ruim, ler `qualityLimitationReason`: `cpu` é encoder, `bandwidth` é upload.

### Fase 1: sala de verdade
Durable Object, chave no link, apelido, lista de transmissões, troca de transmissão.
- [ ] 4 pessoas entram pelo mesmo link; fechar a aba remove a transmissão

### Fase 2: uso sem atrito
Preferências salvas, presets, reconexão, erros, estatísticas.
- [ ] Do link ao ar em menos de 10 segundos
- [ ] Desligar e ligar o Wi-Fi reconecta sozinho

### Fase 3: proteção
Limites, contador, testes de permissão das rotas.
- [ ] Sem token ou com token de outra sala, a API recusa
- [ ] O segredo da Cloudflare não aparece no bundle nem na aba Network

### Fase 4 (opcional): atalho no Discord
Comando `/tela` que responde com o link da sala. Fixar o link no canal já resolve quase tudo.

## O que o dono faz na mão
1. Criar conta na Cloudflare e um app em Realtime > SFU. Conferir se pede cartão.
2. Guardar os segredos com `wrangler secret put`: `REALTIME_APP_ID`, `REALTIME_APP_SECRET`, `ADMIN_SECRET`.
3. Em dev, usar `.dev.vars` e colocar no `.gitignore`.

## Limitações conhecidas
- Celular: assistir, sim; transmitir a tela pelo navegador, não contar com isso.
- Jogo em tela cheia exclusiva pode sair preto. Usar "janela sem bordas".
- O navegador sempre pede para escolher a tela. Não dá para pular.

## Como usar este arquivo com a skill `projeto-do-zero`
Este arquivo é **material de entrada**, não substitui a skill. As fases, paradas e arquivos da skill mandam.

1. **Ideia e escopo:** use Objetivo, Fluxo e "Fora do escopo" como ponto de partida. Pergunte só o que falta e questione o que parecer errado.
2. **Viabilidade:** a Cloudflare Realtime é integração **essencial**. O teste "provar que a imagem presta" acontece aqui, antes do design. Além da chamada real à API, precisa de vídeo passando entre dois PCs. Se falhar, pare e me mostre as alternativas.
3. **Design:** a seção Interface lista só o que precisa existir. O visual sai da conversa sobre meu gosto e das 3 variações por tela.
4. **Construção:** use as fases 1 a 3 daqui como sugestão de fatias.
5. **Áreas críticas para revisão:** segredo da Cloudflare, token e chave da sala, limite de gasto.

Regras fixas:
- Consulte a documentação atual antes de codar: https://developers.cloudflare.com/realtime/ e Durable Objects no plano gratuito. Se divergir daqui, ela vale; avise.
- Segredo nunca no código, no front, em commit ou na conversa.
- No fim de cada etapa, diga o que só um humano pode testar.
