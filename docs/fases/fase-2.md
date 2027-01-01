# Fase 2: uso sem atrito
- [ ] Do link ao ar em menos de 10 segundos
- [ ] Desligar e ligar o Wi-Fi reconecta sozinho
- [ ] Com o ajudante, os amigos ouvem o jogo e não a própria voz; sem ele, a transmissão sai sem som
- [ ] Com o upload limitado de propósito, o bitrate se ajusta sozinho e volta
- [ ] Assistir no celular funciona
- [ ] Modo LoL: da fila à partida e de volta sem clicar em nada; com outra janela na frente, quem assiste vê a espera; o jogo não perde fps além do que já perde transmitindo a tela

## Como é hoje

- **Captura:** `src/app/video/fonte.ts` pede a tela com `audio: false`, até 1920x1080 a 60. A interface `Fonte` já foi feita para receber outra origem.
- **Som:** não existe. `protocolo.ts` só aceita `som: false`, o transmissor só manda vídeo, todo `<video>` é mudo e o aviso "Sem som" é fixo. `sala.ts` e `transmissao.ts` já guardam `noAr.som`.
- **Bitrate:** teto fixo de 12 Mbps por pessoa (`transmissor.ts`), sem olhar o upload nem dividir.
- **Queda:** `ligacao.ts` volta em 1, 2, 4, 8 e 10 s, mas com id novo: quem via dois lado a lado perde a escolha se o transmissor cair. Não percebe ligação morta que não fechou, e o que foi enviado durante a queda some em silêncio. `espectador.ts` tenta de novo uma vez e para no botão.
- **Ajudante e Modo LoL:** só provas em `sonda/som/` (som de uma janela, som do PC menos um processo, ponte até a página). O Modo LoL nunca foi provado.
- **Celular:** assiste em tela emulada; nenhum aparelho real testado neste app.

O que a sonda ensinou e vale aqui:
- Process Loopback do Windows inclui **ou** exclui a árvore de **um** processo por vez. PCM 16 bits, 48 kHz, estéreo, cerca de 192 KB/s.
- O rótulo da trilha traz a janela (`window:<número>:0`) no Chrome 159. Não é documentado: se mudar, sai sem som.
- Fila de 40 a 50 ms no AudioWorklet toca sem buraco; acumulou, descarta até 50 ms. Opus estéreo precisa de ajuste no SDP da resposta (`stereo=1;sprop-stereo=1;maxaveragebitrate=128000`).
- O Chrome pede a permissão `loopback-network` para um site https falar com `127.0.0.1`.

## Como vai ficar

```
página (Chrome) --- ws://127.0.0.1:47613 --- ajudante (Windows): som e "quem está na frente"
      |  vídeo + som direto (WebRTC)
      v
   amigos            a sala só sabe: com ou sem som, e normal | parada | espera
```

### Arquivos afetados

| Arquivo | O que muda | Bloco |
|---|---|---|
| `sonda/lol/` (novo) | prova descartável do Modo LoL | 1, 2 |
| `design/visualizador/r17` a `r21` (novos), `design/telas.md`, `design/DESIGN.md` | telas que faltam | 3 |
| `src/app/telas/*`, `src/app/estilos/*`, `src/app/demo/*` | leves, som, qualidade, espera | 4, 6, 7, 9, 10, 11 |
| `scripts/local.mjs`, `provas/rede.ts` (novo) | rede que cai e aperta, de propósito | 5 |
| `src/regras/{sala,protocolo,transmissao,escolha}.ts`, `src/sala/{sala,presenca}.ts` | voltar como a mesma pessoa; som e estado | 5, 7 |
| `src/regras/{retorno,banda,qualidade,ouvir,parada,lol}.ts` (novos) | lógica pura | 5, 6, 7, 9, 10 |
| `src/app/rede/ligacao.ts`, `src/app/video/{espectador,transmissor,video,sdp,fonte}.ts` | volta, bitrate, áudio | 5, 6, 7 |
| `ajudante/` (novo), `scripts/ajudante.mjs` (novo), `package.json` | o programa | 8, 10 |
| `src/app/som/` (novo) | a página falando com o ajudante | 9, 10 |
| `publico/_headers`, `vite.config.ts` | `connect-src` ganha só `ws://127.0.0.1:47613` | 9 |

### Contratos novos (todos os blocos usam estes nomes)

```ts
// src/regras/sala.ts
type EstadoNoAr = 'normal' | 'parada' | 'espera';          // RN-14 e RN-21
noAr: null | { desde: number; som: boolean; estado: EstadoNoAr };   // também em Visao.transmissoes
```

| Do navegador (`VERSAO = 2`) | Da sala |
|---|---|
| `{tipo:'entrar', versao, apelido, aparelho, volta?: {id, chave}}` | `{tipo:'chave', chave}`: uma vez, só para a própria pessoa |
| `{tipo:'transmitir', som: boolean}` | `{tipo:'sala', visao}` com `som` e `estado` |
| `{tipo:'estado', estado}` | |

| Página para o ajudante (texto exato, sem JSON) | Ajudante para a página |
|---|---|
| `som janela <número>` | `{"tipo":"ola","versao":1}` ao ligar |
| `som tela` | `{"tipo":"som","estado":"ligado\|parado\|recusado"}` |
| `lol` | `{"tipo":"janela","minimizada":true\|false}` |
| `parar` | `{"tipo":"frente","o":"cliente\|partida\|outra","x","y","w","h","mw","mh","monitor","coberta"}` |
| | binário: PCM 16 bits, 48 kHz, estéreo |

## O que não muda

- **Nada é publicado.** Sem conta nova, sem cartão, sem serviço pago, sem assinatura de programa. Tudo roda em `127.0.0.1` ou na rede da casa.
- A sonda no ar e as provas de `sonda/som/`. Nada de `sonda/` é importado pelo app.
- Vídeo direto, STUN, H.264 primeiro, `maintain-resolution` (`RN-05`), limite de 10, celular só assiste (`RN-17`).
- Testes existentes não são enfraquecidos. Três mudam porque a regra mudou, e só eles: `protocolo.test.ts` "som ligado nesta fase" (passa a recusar `som` que não é booleano), `telas.prova.ts` "Sem som informa; não é botão" (vira botão no 9.2) e a versão 1 do protocolo.
- Ficam para a fase 3: senha, dono, removido, trancada. Ficam para depois: H.265, animação 3D, repetidor.

## Regras de execução

- As da fase 1: teste que falha primeiro, um commit por item com a linha indicada, sem descrição nem `Co-Authored-By`, sem push, `npm run check` e `npm run provas` verdes no fim de cada bloco. Nenhum teste usa internet, conta ou a sonda no ar.
- Modelo: `sonnet`, esforço `high`, salvo indicação.
- **Antes de qualquer prova que use placa de vídeo, captura real, som ou instalação:** `tasklist /FI "IMAGENAME eq League of Legends.exe"`. Se listar o processo, há partida: não começar e avisar. Não iniciar, instalar nem encerrar nada do ajudante durante uma partida que não seja a combinada.
- **Nada que toque o jogo:** sem injetar, sem gancho dentro do processo, sem ler memória, sem `OpenProcess` em processo da Riot, sem driver, sem administrador, sem desenhar por cima, sem enviar tecla ou clique, sem falar com a API do cliente. Programa de prova nunca usa nome de executável da Riot.
- Captura da tela real nunca é gravada em arquivo: a prova guarda só números e cores.

### Ordem e paralelo

| Trilha | Blocos | Espera |
|---|---|---|
| Prova do LoL (só `sonda/lol/`) | 1, 2 | dono no bloco 2 |
| Design (só `design/`) | 3 | escolha do dono no fim |
| Código (`src/`), um construtor por vez | 4, 5, 6, 7, 9 | **nada da escolha**, menos o item 9.2b |
| Ajudante (`ajudante/`, `scripts/ajudante.mjs`, `provas/ajudante.prova.ts`) | 8 | nada; pode andar junto com 5 a 7 |
| Depende de escolha | 9.2b, 10, 11.1 | 10 também espera o bloco 2 aprovado |
| Fechamento | 12, 13 | tudo |

Começar pelo 1. As medições de fps do bloco 1 não rodam ao mesmo tempo que `npm run provas`: as duas usam a placa de vídeo.

---

## Bloco 1: Modo LoL, o que o agente prova sozinho

Regras: `RN-21`, `RN-06`. Arquivos só em `sonda/lol/`. Nada disto vira base do app.

**1.1 Recorte sem pesar.** Commit: `test: prova do recorte do Modo LoL`
- `sonda/lol/recorte.html`, `recorte.js`, `recorte.worker.js`, `prova-recorte.mjs`, `jogo.html` (WebGL pesado, com cor fixa e contador de fps).
- Três caminhos com a **tela inteira** capturada e um espectador local: (A) trilha direta, sem recorte; (B) `MediaStreamTrackProcessor` num Worker, `new VideoFrame(quadro, {visibleRect})` e `MediaStreamTrackGenerator`; (C) canvas, só para comparar. Retângulo em números pares.
- Medir, 60 s cada, em ordem A B C B A: fps do jogo falso, fps da captura, ms de codificação por quadro, codificador usado, tamanho recebido. Repetir com a página coberta pelo jogo, que é o caso real (página escondida, timers presos).
- Trocar o retângulo no meio (1280x720 para tela inteira e volta) sem nova oferta: a imagem segue e o tamanho acompanha.
- O Chrome da prova roda sem janela com `--auto-select-desktop-capture-source`; o jogo falso **precisa aparecer na tela**, então pedir ao coordenador um momento com o PC livre.

**1.2 Quem está na frente.** Commit: `test: prova da janela da frente`
- `sonda/lol/frente.cs` (compilado com o `csc.exe` do Windows, como em `sonda/som/`), janelas de prova `prova-cliente.exe` e `prova-partida.exe`.
- A cada 16 ms: `GetForegroundWindow`, `GetWindowThreadProcessId`, nome do processo por `CreateToolhelp32Snapshot` (não abre o processo), `DwmGetWindowAttribute` para o retângulo real, monitor, e se há janela visível por cima (ordem Z, ignorando as ocultas pelo DWM). Ciente de DPI por monitor.
- Provar: troca percebida em até 50 ms; retângulo certo com escala de 100% e 125%; Alt+Tab, menu Iniciar e Win+Tab contam como "outra"; aviso do Windows por cima conta como "coberta"; custo de CPU abaixo de 1%.
- Descobrir o que o rótulo `screen:<n>:0` do Chrome diz e se dá para ligá-lo ao monitor do Windows. Não confirmado. Sem isso e com mais de um monitor, o modo não começa.
- Modo `observar`: grava em `logs/lol.txt` (fora do git) só nome do processo, classe, tamanho, monitor e árvore de processos **da Riot**. Qualquer outro programa vira a palavra `outra`, sem título.

**1.3 Som dos dois.** Commit: `test: prova do som de cliente e partida`
- Um processo pai de prova abre um filho **depois** de a captura começar. Responder: incluir a árvore do pai pega o filho novo? Se sim, uma captura serve para cliente e partida. Se não, duas capturas somadas no ajudante.
- Medir o buraco ao trocar de processo capturado: alvo até 300 ms.

**Pronto quando** (números em `docs/fontes.md`, seção "Modo LoL", sem dado pessoal):

| Pergunta | Passa | Não passa |
|---|---|---|
| fps do jogo falso em B contra A | pelo menos 97% | tentar B só quando a janela não ocupa a tela toda; senão, parar e levar ao dono |
| captura em B com folga na placa | pelo menos 55 fps | idem |
| trocar retângulo | sem nova oferta, sem quadro da janela errada | idem |
| som de pai e filho | sem outro programa junto | duas capturas |

---

## Bloco 2: Modo LoL numa partida de verdade (DONO PRESENTE)

Regras: `RN-21`. Só começa com o bloco 1 aprovado e o ok do dono ao risco abaixo. Arquivos: `sonda/lol/`, `docs/fontes.md`. Commit: `docs: resultado do Modo LoL na partida`.

**Risco a dizer ao dono antes:** a prova só pergunta ao Windows qual janela está na frente e pede ao Windows o som do programa, sem tocar no jogo. É o mesmo tipo de pedido que gravadores de tela fazem. Mesmo assim o Vanguard é fechado, a Riot não publica uma lista do que aceita e **não há garantia**. Por isso: primeiro só o cliente aberto, depois a **Ferramenta de Treino**, nunca uma ranqueada. Qualquer aviso do Vanguard encerra a prova e o Modo LoL.

Preparação do agente, sem partida: compilar, abrir a página local da prova e conferir que tudo liga. Depois disso o agente não inicia nem encerra nada até o dono avisar que a partida acabou.

1. **Cliente aberto:** o observador anota processos, classe e tamanho. Esperado, não confirmado: `LeagueClientUx.exe` (janela), `LeagueClient.exe` (pai), `League of Legends.exe` (partida). O `Riot Client` mostra e-mail no login e conta sempre como "outra".
2. **Ferramenta de Treino, parado no mesmo lugar,** contador de fps do jogo (Ctrl+F), 60 s em cada situação, com o dono trocando no botão da página: sem transmitir; tela inteira direta (A); recorte (B); A de novo. O dono diz os números.
3. **Ida e volta sem clicar:** cliente, entrar na partida, Alt+Tab para outra janela, voltar, sair da partida. Conferir imagem, espera, som dos dois e se a captura sobrevive à troca de modo de tela.
4. Anotar: modo de vídeo do jogo (sem bordas ou tela cheia exclusiva), quantos monitores, o que aparece por cima (overlay do Discord, da placa, avisos do Windows).

**Pronto quando:** fps em B pelo menos 97% de A; ida e volta sem clique; nenhum quadro de outra janela; som do cliente e da partida; nenhum aviso do Vanguard. Resultado em `docs/fontes.md` e a linha "Não provado" da `RN-21` corrigida.

**Se falhar:** registrar o motivo, parar o bloco 10 e perguntar ao dono entre tela inteira só durante a partida, janela escolhida à mão ou tirar o modo. Os outros blocos seguem.

---

## Bloco 3: telas que faltam (só `design/`)

Processo de design da skill, **3 variações de cada**, dentro da identidade B e das regras de `design/DESIGN.md`. O dono escolhe antes do código. Sem arte, logo ou nome de personagem da Riot. Testar com os 5 nomes, em 1280x720 e 390x844.

**3.1 Modo LoL.** Commit: `design: variações do Modo LoL`

| Arquivo | Tela | Situações |
|---|---|---|
| `r17` | **Espera, para quem assiste** | um vídeo, lado a lado, celular, miniatura, tela cheia |
| `r18` | **Onde se liga o modo** | desligado, ligado, sem ajudante, escolheu janela em vez da tela inteira, mais de um monitor |
| `r19` | **Modo ligado, para quem transmite** | mostrando o cliente, mostrando a partida, na espera (saber que ninguém está vendo sua tela) |

**3.2 O resto.** Commit: `design: variações do som bloqueado e de conectando`

| Arquivo | Tela | Situações |
|---|---|---|
| `r20` | **Ajudante, além do que já foi aprovado** | o navegador vai pedir permissão, navegador bloqueou, versão antiga |
| `r21` | **Conectando** | primeira vez, voltando de uma queda (último quadro parado), demorando |

**3.3 Escolha do dono (DONO PRESENTE).** Commit: `docs: telas da fase 2 escolhidas`. Mostrar no visualizador, anotar em `design/telas.md` e `design/DESIGN.md`.

Não precisam de variação, porque já há desenho aprovado: oferta e instalação do ajudante (R10 A, em `r9.js`), balão de qualidade, avisos de minimizado e internet fraca (R11 A), imagem parada, botão de som e "Ativar o som" (R3 A). Os leves do bloco 4 reusam peças existentes.

---

## Bloco 4: leves da fase 1

Regras: `RN-02`, `RN-12`, `RN-13`, `RN-16`. Provas em `provas/entrada.prova.ts` e `provas/telas.prova.ts`.

**4.1 Apelido.** Commit: `fix: apelido avisa quando corta ou fica vazio`
- `telas/entrada.ts`: o campo ganha foco ao abrir, só no PC (no celular abriria o teclado).
- `telas/entrada.ts` e `telas/apelido.ts`: passou de 20, avisa "Até 20 letras" e mostra o nome como ficará. Trocar por só espaços **mantém a caixa aberta** e avisa "Digite um apelido". Contar por `limparApelido`; não criar outra conta.

**4.2 Sair das telas.** Commits: `fix: Esc cancela antes de transmitir`, `fix: tela cheia com nome e saída`
- `telas/antes.ts`: Esc vale Cancelar; o ouvinte sai junto com a tela.
- `telas/assistir.ts`: com um vídeo, a tela cheia é da tela inteira da sala, com nome e controles; com vários, da figura, que já tem legenda. O botão vira "Sair da tela cheia" conforme `fullscreenchange`. iPhone segue no nativo.

**4.3 Parar com sala e fila lotadas.** Commit: `fix: dá para parar com a sala lotada`
- `principal.ts`, `telas/sala.ts`, `telas/cheia.ts`: no `4009` ou na fila, se ainda captura, a tela de sala cheia ganha "Sua tela ainda está sendo capturada" e o botão Parar. No `4009` os envios fecham, porque a pessoa está fora da sala (`video.ts` ganha `foraDaSala()`).
- Prova: `page.routeWebSocket` faz a sala falsa cair e responder `4009`, e depois `cheia`. Conferir envio zerado, botão visível e captura encerrada ao clicar.
- `demo/quatro.css`: sem vazar em 390 px.

**Pronto quando:** cada item tem uma prova que falhava antes. Apagar de `docs/depois.md` só o que foi resolvido.

---

## Bloco 5: cair e voltar sozinho

Regras: `RN-03`, `RN-04`, `RN-12`, `RN-13`. **5.2 é ÁREA CRÍTICA** (quem volta como quem).

**5.1 Rede de mentira.** Commits: `fix: servidor local com pastas separadas`, `test: rede que cai e aperta`
- `scripts/local.mjs`: os dois processos usam hoje a mesma pasta `--persist-to`, causa provável do `SQLITE_BUSY`. O Pages passa a usar `<estado>/pages`; a sala segue em `<estado>`. Provar com 10 subidas seguidas.
- `provas/rede.ts`: intermediário TCP na frente do site e UDP no meio do vídeo (troca a porta nos candidatos). Comandos `cortar()`, `religar()`, `limitar(kbps)`. Sem administrador e sem mexer na rede do PC. Antes de escrever o UDP, testar se `Network.emulateNetworkConditions` do Chrome limita o WebRTC; se limitar e cortar de verdade, usar isso.

**5.2 Voltar como a mesma pessoa.** Commit: `feat: quem cai volta como a mesma pessoa`
- `src/regras/retorno.ts` e `.test.ts`: `podeVoltar(registro, {chave, agora})`. `src/regras/sala.ts`: `retomar(sala, id, apelido)` conserva `desde`, `fase`, `noAr` e `vendo`.
- `src/sala/sala.ts`: tabela `retorno(id TEXT PRIMARY KEY, chave TEXT, ate INTEGER)`, `meta.esquema = 2` com migração de quem está no 1. Ao entrar, sorteia `chave` e manda `{tipo:'chave'}`. Ao sair, `ate` fica em 10 min; vencidos são apagados na próxima entrada.
- `entrar` com `volta` válida: se o id ainda está na sala, o anexo do socket antigo é limpo **antes**, ele fecha com `4002` e a pessoa passa para o novo; se já saiu, entra por `entrar()` com o mesmo id, respeitando as 10 vagas. Inválida ou vencida: entra como pessoa nova, sem dizer por quê. O retrato é mandado sempre a quem voltou.
- A chave vive só na memória da página: não vai para `localStorage`, `visao`, log ou outra pessoa. Recarregar é pessoa nova.
- Casos: chave errada; id de outro com a minha chave; chave vencida; voltar duas vezes; voltar com a sala cheia; voltar da fila; o socket antigo mandar mensagem ou fechar depois da troca sem derrubar o novo.

**5.3 O navegador volta.** Commits: `feat: ligação percebe a queda`, `feat: vídeo volta sozinho`
- `ligacao.ts`: sem `q` nem outra mensagem por 35 s, fecha e reabre; o evento `online` tenta na hora e zera a espera. Ao voltar, a sala é acertada com a verdade da página: manda `transmitir` ou `parar` conforme a captura, e `assistir` sempre (`espectador.ts` ganha `reanunciar()`).
- Mesmo id: nenhuma conexão viva é fechada, o vídeo não pisca.
- `espectador.ts`: quem **já viu imagem** e perdeu (`failed`, ou `disconnected` por 5 s) fica em `voltando`, com o último quadro, e tenta em 1, 2, 4, 8 e 10 s enquanto a transmissão existir, por até 2 min; depois, o botão. A primeira conexão segue como está (15 s, uma nova tentativa, botão), e os testes dela também.
- `escolha.ts`: lembra por 10 min as vistas que sumiram e as repõe quando o mesmo id volta, se a pessoa não escolheu outra coisa nesse meio tempo.

**Pronto quando:** `provas/volta.prova.ts` mostra, com dois vídeos lado a lado: queda de 10 s do espectador e do transmissor, e queda de 60 s do transmissor (já fora da sala). Nos três, a imagem volta em até 15 s depois de a rede voltar, lado a lado, sem clique. Parar durante a queda tira do ar ao voltar. `provas/sala.prova.ts` cobre os casos do 5.2.

---

## Bloco 6: bitrate e qualidade

Regras: `RN-05`, `RN-15`. Sem dependência nova.

**6.1 A conta.** Commit: `feat: regra que divide o upload`. Arquivos: `src/regras/banda.ts` e `.test.ts`.
- `dividir(estado, medidas, agora)` devolve `{estado, tetos, fraca}`. Medida por espectador: bits enviados, `availableOutgoingBitrate`, perda, ida e volta.
- Aperto de um espectador: disponível abaixo de 90% do teto dele, perda acima de 5% ou ida e volta 150 ms acima da menor já vista. **Todos** apertados por 2 leituras: o problema é o upload, e o orçamento vira 85% do que está saindo. **Alguns**: é a internet deles; os outros não perdem nada.
- 10 s sem aperto: sobe 10% a cada 5 s, até o teto da qualidade vezes o número de espectadores. Por pessoa: orçamento dividido igualmente, mínimo de 1 Mbps.
- Casos: um, dois e nove espectadores; entra e sai gente; medida faltando; oscilação não faz o teto subir e descer a cada leitura.

**6.2 Ligar no vídeo.** Commit: `feat: bitrate se ajusta ao upload`
- `transmissor.ts` lê `getStats` a cada 2 s, só com plateia, e aplica por `setParameters` (`maxBitrate`), preservando `maintain-resolution`. Aviso R11 "Sua internet está fraca" quando `fraca` durar 5 s.

**6.3 Qualidade.** Commit: `feat: escolher resolução e fps`
- `src/regras/qualidade.ts`: lê o que está salvo (`goroseitv.transmissao`) e volta ao padrão 1080p, 60, com som se vier estragado. Tetos: 720p30 4, 720p60 6, 1080p30 8, 1080p60 e original 12 Mbps.
- Balão R11 A em `telas/noar.ts`; valor inicial em `fonte.ts`; troca ao vivo por `applyConstraints`. Se o Chrome não obedecer na captura de tela, `scaleResolutionDownBy` e `maxFramerate`.

**Pronto quando:** `provas/banda.prova.ts`, com dois espectadores: limitar a cerca de um terço do que saía reduz o total para dentro do limite em até 15 s, com quadros subindo e largura igual; tirar o limite devolve pelo menos 80% em até 60 s. Trocar para 720p30 muda o recebido sem nova conexão e continua salvo ao recarregar.

---

## Bloco 7: som e estado atravessam a sala

Regras: `RN-06`, `RN-14`, `RN-15`. 7.1 mexe em arquivos da **área crítica** (`protocolo.ts`, `transmissao.ts`).

**7.1 A sala sabe.** Commit: `feat: sala sabe do som e da espera`
- `protocolo.ts`, `sala.ts`, `transmissao.ts` e testes: `som` booleano; `mudarEstado(sala, id, estado)` só vale para quem está no ar e volta a `normal` ao parar. `VERSAO = 2`. Estado desconhecido é mensagem inválida. Atualizar `invariantes.test.ts`.

**7.2 Áudio na conexão.** Commit: `feat: som vai junto com o vídeo`
- `transmissor.ts`: toda conexão nasce com um transceptor de áudio, vazio se não há som. Ligar, desligar ou trocar usa `replaceTrack`, sem nova oferta, e reenvia `transmitir` com o `som` verdadeiro. `ligacao.ts` e `transmissor.ts` param de mandar `som: false` fixo.
- `sdp.ts`: Opus estéreo a 128 kbps na resposta, aplicado como na sonda. `espectador.ts`: as duas trilhas no mesmo `MediaStream`.
- `demo/fonte-falsa.ts`: cada jogo ganha um tom próprio, para a prova saber de quem é o som.

**7.3 Quem assiste ouve.** Commit: `feat: ouvir uma transmissão por vez`
- `src/regras/ouvir.ts` e `.test.ts`: um vídeo com som por vez; ver outro leva o som; fechar passa ao que ficou; a própria tela é sempre muda. Quem transmite a **tela inteira com som** não ouve os outros, senão o som deles voltaria em laço (dúvida 1).
- `telas/assistir.ts`: botão de som e "Ativar o som" quando o navegador recusar tocar (R3 A). "Sem som" só quando `som` é falso.

**Pronto quando:** na prova, o tom certo chega ao espectador; com dois vídeos, só um é ouvido; o botão troca; desligar o som na origem mostra "Sem som" a todos em até 2 s sem piscar a imagem.

---

## Bloco 8: o ajudante (ÁREA CRÍTICA)

Regras: `RN-06`. Arquivos: `ajudante/*.cs`, `ajudante/icone.ico`, `scripts/ajudante.mjs`, `provas/ajudante.prova.ts`. Acrescentar em "Áreas críticas" do `PROJETO.md`: quem comanda o ajudante e quem volta como quem.

C# compilado com o `csc.exe` que já vem no Windows (.NET Framework 4, C# 5): um arquivo só, sem biblioteca externa e sem nada a baixar. O `.exe` **não** vai para o git: `scripts/ajudante.mjs` gera `dist/site/ajudante/goroseitv-ajudante.exe` no `npm run build`.

Três compilações, pela opção `/define`: a do site, que só aceita `https://goroseitv.pages.dev`; `LOCAL`, usada por `npm run dev`, que só aceita `http://127.0.0.1:8787`; `PROVA`, com porta, origem, nomes de processo, pasta e chave do registro por parâmetro. Uma prova abre a do site e confere que os textos das outras duas não estão lá.

**8.1 Porta fechada para todo mundo, menos o site.** Commit: `feat: ajudante só obedece ao site`
- `Programa.cs`, `Porta.cs`. Escuta só em `127.0.0.1:47613`; porta ocupada, avisa no ícone e sai.
- Aceita só `GET /v1` com `Upgrade: websocket`, `Origin` **idêntica** à compilada e `Host` igual a `127.0.0.1:47613` (barra site que aponta um domínio para `127.0.0.1`). Sem cabeçalho de liberação para outros sites. Cabeçalho até 8 KB, 3 s para chegar.
- Mensagem: só texto, mascarada, inteira, até 64 bytes, igual a um dos quatro comandos. Qualquer outra coisa fecha. O que não responde em 1 s é desligado. Uma ligação por vez; a mais nova vale.
- Sem ligação ou sem comando, nenhum som é capturado. Não grava arquivo, não registra, não acessa a internet, não recebe caminho, comando ou número de processo.
- Limite honesto: outro **programa** no PC pode fingir a origem, mas ele já poderia capturar o som sozinho. E quem controlar o site controla o ajudante: por isso o ícone mostra quando há som saindo.

**8.2 O som certo.** Commit: `feat: ajudante manda o som da janela ou da tela`
- `Som.cs`, `Processos.cs`. `som janela <n>`: inclui a árvore do dono da janela; janela inexistente, do próprio ajudante ou do **Discord** é recusada. Aplicativo da loja (`ApplicationFrameHost`): usar a janela filha de outro processo; sem ela, recusar.
- `som tela`: exclui a árvore do Discord, achando o processo raiz (`Discord`, `DiscordPTB`, `DiscordCanary`). Confere a cada 2 s: Discord que abriu ou reabriu refaz a captura. Dois Discords abertos: o Windows só exclui um, então **recusa**. Na dúvida, sem som; nunca manda tudo.
- Avisa quando a janela é minimizada ou volta (`IsIconic`).

**8.3 Instalar, atualizar e sair.** Commit: `feat: ajudante se instala sozinho`
- `Instalar.cs`. Abrir o arquivo baixado grava uma cópia em `%LOCALAPPDATA%\goroseitv\`, sem administrador; registra para abrir com o Windows e aparecer em Aplicativos instalados (só no usuário atual); pede à versão antiga que saia, troca e abre a nova.
- Ícone perto do relógio, com a logo: "Parado" ou "Mandando som para o goroseitv", e Sair. Remover por Aplicativos apaga arquivo e registros.
- A página pede a versão mínima; mais antiga, mostra atualizar.
- Não há assinatura: o Windows avisa que é desconhecido, e a tela R10 já explica. Com o Controle Inteligente de Aplicativos ligado, o Windows 11 pode barrar sem opção: nesse caso a pessoa segue sem som. Não sugerir desligar proteção.

**Pronto quando:** `provas/ajudante.prova.ts` (compilação `PROVA`, pasta e registro temporários, tons baixos) mostra: origem parecida (`https://goroseitv.pages.dev.exemplo.com`, `http://`, prévia `x.goroseitv.pages.dev`, `null`, sem origem), `Host` estranho, caminho estranho, mensagem gigante, binária, quebrada e sem máscara são recusados, sem derrubar o programa; outro endereço da máquina não conecta; só a janela escolhida é ouvida; a "voz" excluída fica no nível do fundo, inclusive se abrir depois; instalar, atualizar e remover não deixam resto. CPU abaixo de 2% mandando som.

---

## Bloco 9: a página fala com o ajudante

Regras: `RN-06`, `RN-14`, `RN-15`. Depende de 7 e 8.

**9.1 A ponte.** Commit: `feat: som do ajudante na transmissão`
- `src/app/som/ajudante.ts` (ligação, comandos, leitura conferida do que chega: o ajudante também é dado de fora), `src/app/som/fila.worklet.ts` (fila de 50 ms, descarte), `src/app/som/origem.ts` (rótulo da trilha para comando; aba do navegador e rótulo desconhecido ficam sem som). Todos com teste.
- `publico/_headers`: `connect-src 'self' ws://127.0.0.1:47613`, mais nada. No demo, a porta da prova entra pelo mesmo caminho que já troca `frame-ancestors` em `vite.config.ts`. O worklet é arquivo do site, não `blob:`.
- A página **não** procura o ajudante ao abrir se a permissão `loopback-network` ainda não foi dada: quem só assiste não pode ver um pedido estranho. Com ela dada, liga em silêncio.
- Ajudante que some no meio: o vídeo segue, `som` vira falso e tenta ligar de novo. Parar manda `parar` e fecha.

**9.2 Tela de Som e balão.** Commits: (a) `feat: tela do ajudante de som`, (b) `feat: som bloqueado e ajudante antigo`
- (a) `telas/som.ts` e `estilos/som.css` com R10 A. Transmitir, com som escolhido e sem ajudante: Instalar baixa o arquivo e espera, ou segue sem som, e a escolha fica salva. Ajudante ligou: mostra um botão para escolher a janela, porque o navegador exige um clique novo. Com o ajudante pronto ou "sem som" salvo, Transmitir abre a janela **direto do clique**, sem espera no meio.
- Balão de som em `noar.ts` vira botão: liga, desliga ou abre a tela de Som. Alerta R11 quando está sem som.
- (b) espera a escolha do `r20`.

**9.3 Imagem parada.** Commit: `feat: avisa quando o jogo parece minimizado`
- `src/regras/parada.ts` e `.test.ts`: com ajudante, vale o que ele diz da janela; sem ele, menos de 10 fps na captura por 5 s. Volta com 2 s normais. Manda `estado` e mostra R11 a quem transmite e R3 "A imagem parou" a quem assiste.

**Pronto quando:** `provas/som.prova.ts` faz o caminho inteiro (ajudante de prova, página, WebRTC, espectador) com janela e com tela: jogo ouvido, voz no nível do fundo. Sem ajudante, permissão negada e ajudante morto no meio, a transmissão segue com "Sem som". Medir a diferença entre imagem e som com clarão e bipe: até 150 ms. Testar a permissão com `--ip-address-space-overrides`; se não reproduzir, o aviso real fica para o site publicado.

---

## Bloco 10: Modo LoL no app

Regras: `RN-21`, `RN-04`, `RN-06`. Só com o bloco 2 aprovado e `r17` a `r19` escolhidas. **10.1 entra na revisão** da área crítica do ajudante.

**10.1 O ajudante olha a frente.** Commit: `feat: ajudante diz se o LoL está na frente`
- `ajudante/Lol.cs`, com os nomes de processo confirmados no bloco 2. Comando `lol`: manda `frente` a cada 16 ms e o som do LoL, do jeito provado no 1.3. Outra janela: só a palavra `outra`, sem nome, título nem tamanho. Com outra na frente, o som do LoL também para.

**10.2 Só passa o que é LoL.** Commit: `feat: recorte do Modo LoL`
- `src/regras/lol.ts` e `.test.ts`: decide o recorte ou nada. Um quadro só sai se um `frente` do LoL chegou **depois** dele; ao voltar para o LoL, espera 200 ms; coberta, outro monitor, retângulo inválido ou 200 ms sem notícia do ajudante fecham tudo. Na dúvida, nada passa.
- `src/app/video/fonte-lol.ts` e `recorte.worker.ts`: outra `Fonte`. Exige `displaySurface: 'monitor'`. Janela do tamanho da tela passa sem recorte, pela mesma porta. Estado `espera` vai para a sala só depois de 700 ms, para um Alt+Tab rápido não piscar.

**10.3 As telas.** Commits: `feat: ligar o Modo LoL`, `feat: espera do Modo LoL`
- As escolhidas, em `src/app/telas/` e `demo/cenas.ts`. Sem ajudante, leva à tela de Som. Navegador sem recorte (Firefox): o modo não aparece.

**Pronto quando:** `provas/lol.prova.ts`, com janelas de prova: cliente, partida, outra, cliente, sem clique. Em 50 trocas, **nenhum** quadro com a cor da outra janela chega ao espectador. Matar o ajudante leva à espera em até 1 s. Só o som do LoL é ouvido.

---

## Bloco 11: conectando e celular

Regras: `RN-04`, `RN-17`.

**11.1 Conectando.** Commit: `feat: mostra que está conectando`. Espera a escolha do `r21`. `telas/assistir.ts`, estados `conectando` e `voltando`.

**11.2 Celular de verdade.** Commits: `feat: celular não apaga assistindo`, `chore: site na rede da casa`
- Trava de tela (`navigator.wakeLock`) enquanto há vídeo visível; sem suporte, segue sem.
- `npm run celular`: servidor no endereço da rede local. Fora de `https` faltam `crypto.randomUUID` e a área de transferência: sortear id por `getRandomValues` e manter o aviso de copiar à mão. Não abre nada para a internet; o Windows pode pedir para liberar a rede privada, e quem decide é o dono.

**Pronto quando:** provas em 390x844 com toque: assistir, trocar, lado a lado, ativar o som, tela cheia, girar. Nenhum "Transmitir", ajudante ou Modo LoL no celular.

---

## Bloco 12: critérios

**12.1 Provas automáticas.** Commit: `test: critérios da fase 2`. Arquivo: `provas/fase-2.prova.ts`; prints em `docs/provas/fase-2/`, só com nomes inventados.

| Critério | Prova do agente | Falta o dono |
|---|---|---|
| Link ao ar em 10 s | perfil vazio, digitação em ritmo humano, tela inventada: de abrir o endereço ao primeiro quadro no amigo; repetir 5 vezes, vale a pior | uma vez com cronômetro, escolhendo a janela de verdade |
| Wi-Fi | bloco 5, três quedas | desligar e ligar o Wi-Fi do celular assistindo |
| Ajudante | bloco 9, tons | jogo real com o teste de microfone do Discord, que toca a própria voz |
| Upload limitado | bloco 6 | nada |
| Celular | bloco 11 | abrir no aparelho e assistir |
| Modo LoL | bloco 10 | Ferramenta de Treino, com as mesmas medidas do bloco 2, agora no app |

**12.2 Demo.** Commit: `feat: demo com som e queda`. `npm run demo` ganha por quadro: derrubar e religar a internet, com som, espera do LoL.

**Pronto quando:** `npm run provas` passa 3 vezes seguidas. Critério só é marcado com a coluna do dono cumprida.

---

## Bloco 13: fechar a fase

**13.1 Agente `cliente`** no demo e no site local, até 3 rodadas; graves e médios corrigidos com teste que falha antes; leves em `docs/depois.md`.

**13.2 Revisão externa da área crítica:** `/security-review` e `.revisao.md` com `ajudante/`, `scripts/ajudante.mjs`, `publico/_headers`, `src/app/som/`, `src/regras/{retorno,sala,protocolo,transmissao,sinais,lol}.ts`, `src/sala/`. Obrigatória antes do push de fim de fase. Status `ESPERANDO_DONO`.

**13.3 Roteiro do dono,** numa sessão só: agente instala o ajudante antes; link ao ar com cronômetro; som com Discord; celular com Wi-Fi desligado e ligado; Modo LoL na Ferramenta de Treino. Retorno em lista: errado, sobrando, faltando.

## Riscos

- **Anti-cheat:** baixo, não nulo. Ver bloco 2. Os amigos que usarem o modo correm o mesmo risco e a tela `r18` deve dizer isso.
- **Overlay por cima do LoL:** a captura é da tela, então aviso do Windows ou overlay do Discord sairia junto. O plano fecha a imagem quando há janela por cima; se o overlay estiver sempre lá, o modo viveria na espera. Decidir com o que o bloco 2 mostrar (dúvida 2).
- **Discord no navegador** ou programa alternativo: o som vai junto na tela inteira, e na janela do próprio navegador. Não há como separar. A tela de Som precisa dizer.
- **Rótulo da trilha** não documentado: se o Chrome mudar, cai para sem som, nunca para som errado.
- **Antivírus** pode estranhar programa pequeno, sem assinatura, que abre com o Windows.
- **Windows 10 antigo** pode não ter a captura por processo: recusa e segue sem som.
- **Permissão no Brave e no Opera** e o aviso real do Chrome só serão vistos com o site publicado.

## Dúvidas que só o dono resolve

Entre parênteses, o que será feito sem resposta. Só a 3 trava, e só o bloco 2.

1. Quem transmite a tela inteira com som deixa de ouvir as outras transmissões, para não virar eco. Pode ser? (Sim.)
2. Com overlay ou aviso por cima do LoL: mostrar a espera ou deixar passar? (Espera.)
3. Aceita o risco do anti-cheat descrito no bloco 2, começando pela Ferramenta de Treino? (Sem ok, o bloco 2 não roda.)
4. O ajudante abre junto com o Windows e fica num ícone perto do relógio. Pode ser? (Sim.)
5. Quem seguir sem som uma vez não vê mais a oferta do ajudante; volta a ela pelo balão "Sem som". Pode ser? (Sim.)
6. Joga LoL sem bordas ou em tela cheia, e com quantos monitores? (Descoberto no bloco 2.)

## O que exige o dono presente

- PC livre, sem uso, para a medição de fps do 1.1.
- Bloco 2: cliente logado e Ferramenta de Treino.
- 3.3: escolher as telas.
- 13.2: colar a revisão externa.
- 13.3: roteiro final, com celular e Discord.
- Depois da fase 3, com o site publicado: 10 min com um amigo, permissão no Brave e no Opera.
