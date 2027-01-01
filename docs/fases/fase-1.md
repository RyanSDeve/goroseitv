# Fase 1: sala de verdade
- [ ] 4 pessoas entram pelo mesmo endereço, só com apelido
- [ ] Duas transmissões ao mesmo tempo, vistas lado a lado
- [ ] Fechar a aba tira a transmissão da sala

## Como é hoje

- O app não existe: `src/regras/` está vazio e o `npm run check` só tem a base (tipos, lint, fronteiras, testes).
- A `sonda/` provou sinais por Durable Object e vídeo direto em H.264, com um transmissor só e uma chave. Nenhum arquivo dela é importado; só se reaproveita o que ela ensinou (abaixo).
- O visual está aprovado em `design/prototipo.html`. As telas são as variações citadas em cada bloco.

O que a sonda ensinou e vale aqui:
- `degradationPreference = 'maintain-resolution'`, aplicado por `setParameters` depois de conectar. `maintain-framerate` encolhe a imagem e ela não volta (`RN-05`).
- H.264 primeiro, perfil High antes do Baseline. H.265 pode conectar e não mostrar quadro: fica fora desta fase.
- `contentHint = 'motion'` e início de bitrate alto no SDP da resposta (`x-google-start-bitrate`), senão a imagem demora a subir.
- STUN `stun:stun.cloudflare.com:3478`, `bundlePolicy: 'max-bundle'`.
- Cada lado trata os sinais em fila: candidato que chega antes do SDP não pode ser perdido.

## Como vai ficar

```
navegador (dist/site, Vite) -> Pages /api/* (functions/) -> Worker goroseitv-sala, Durable Object "unica"
navegador <---------------- vídeo direto (WebRTC) ----------------> navegador
```

| Pasta ou arquivo | O que é | Pode importar |
|---|---|---|
| `src/regras/` | lógica pura, sem relógio, sorteio, rede ou DOM (entram por parâmetro) | só `src/regras/` |
| `src/sala/` | Worker e Durable Object: guarda, chama a regra, envia | `src/regras/` |
| `src/app/` | tela, rede e vídeo no navegador | `src/regras/` |
| `src/app/demo/` | modo demo; só entra no build `demo` | `src/app/`, `src/regras/` |
| `functions/api/[[rota]].ts` | repassa `/api/ws` e `/api/saude` ao Durable Object | nada de `src/app/` |
| `publico/` | `_routes.json`, `_headers` | |
| `provas/` | testes com servidor local e com Chrome sem janela | tudo |
| `wrangler.jsonc` | Pages (`pages_build_output_dir: dist/site`, binding `SALA` com `script_name: goroseitv-sala`) | |
| `wrangler.sala.jsonc` | Worker da sala (`workers_dev: false`, `preview_urls: false`) | |

### Contratos (todos os blocos usam estes nomes)

```ts
// src/regras/sala.ts
type Aparelho = 'pc' | 'celular';
interface Vendo { id: string; conexao: string }           // conexao: sorteada por quem assiste, nova a cada tentativa
interface Pessoa {
  id: string; apelido: string; aparelho: Aparelho; desde: number;
  fase: 'sala' | 'fila';
  noAr: null | { desde: number; som: boolean };            // som é sempre false nesta fase (RN-06)
  vendo: readonly Vendo[];
}
type Sala = readonly Pessoa[];
interface Visao {                                          // tudo que UMA pessoa pode saber
  voce: { id: string; apelido: string; noAr: boolean };
  transmissoes: { id: string; apelido: string; desde: number; som: boolean }[];  // sem a própria, da mais antiga à mais nova
  plateia: { id: string; apelido: string; conexao: string }[];                   // vazia para quem não transmite
}
```

| Do navegador | Da sala |
|---|---|
| `{tipo:'entrar', versao:1, apelido, aparelho}` | `{tipo:'sala', visao}`: retrato inteiro, a cada mudança |
| `{tipo:'apelido', apelido}` | `{tipo:'cheia', max:10}`: está na fila, entra sozinho |
| `{tipo:'transmitir', som:false}` e `{tipo:'parar'}` | `{tipo:'sinal', de, conexao, dados}` |
| `{tipo:'assistir', vendo: Vendo[]}`: a lista inteira, até 4 | `{tipo:'recusa', motivo}` |
| `{tipo:'sinal', para, conexao, dados}` | |

- `dados` é `{descricao:{type,sdp}}` ou `{candidato}`. Quem transmite sempre faz a oferta.
- O `id` é sorteado no servidor. O `de` de um sinal é preenchido pelo servidor, nunca lido do cliente.
- Vida: o navegador manda o texto `p` a cada 15 s e recebe `q` por `setWebSocketAutoResponse`, sem acordar o Durable Object.
- Fechamentos: `4000` mensagem inválida, `4001` versão antiga (a página recarrega uma vez), `4002` sumiu, `4009` sem lugar nem na fila. Reservados para a fase 3: `4003` removido, `4004` senha mudou, `4005` sala trancada.

### Onde fica o espaço para depois

- **Senha e dono (fase 3, área crítica):** toda entrada passa por `entrar()` e todo sinal por `podeSinalizar()`, em `src/regras/`. A senha entra como mais uma condição nessas duas funções e num campo `acesso` da mensagem `entrar`; não se cria outro caminho. `/api/saude` não devolve nada sobre pessoas.
- **Derrubar vídeo (fase 3):** quem transmite fecha a conexão de quem sumiu da `plateia`. O servidor corta o vídeo alheio só mudando a visão.
- **Som (fase 2):** `noAr.som` já viaja; `capturar()` devolve um `MediaStream` e o transmissor aceita faixa de áudio opcional. Nesta fase ela nunca existe.
- **Modo LoL (`RN-21`) e qualidade (`RN-15`):** a origem do vídeo é a interface `Fonte { iniciar(): Promise<MediaStream>; parar(): void }`. Trocar a faixa no meio usa `replaceTrack`, sem nova oferta.
- **Histórico (`RN-19`):** o SQLite do Durable Object já nasce com tabela e número de esquema.

## O que não muda

- `sonda/`, `design/`, a Cloudflare e a conta do dono. Nada é publicado pelos blocos 1 a 9.
- Regras existentes do `check`: só se acrescenta. Nenhum teste é enfraquecido.
- Ficam para depois: som pelo ajudante e tela de Som, botões de som, escolha de qualidade, divisão do bitrate pelo upload, aviso de minimizado (`RN-14`), senha, trancada, removido, área do dono, modo LoL, H.265.
- Na reconexão desta fase, a pessoa volta com id novo e a escolha de dois vídeos se perde. Voltar igual é a fase 2.

## Regras de execução

- Um construtor por vez, na ordem dos blocos. Teste que falha primeiro, depois o código. Um commit por item numerado, com a linha indicada, sem descrição nem `Co-Authored-By`. Sem push.
- Modelo: `sonnet`, esforço `high` onde indicado. Tarefa mecânica: `haiku`, `low`.
- Fim de todo bloco: `npm run check` verde. A partir do bloco 1, também `npm run provas`.
- Teste nunca usa internet, conta ou a sonda no ar: servidor local, `iceServers: []` no build demo, Chrome sem janela e perfil temporário.
- Dependência nova só a listada no bloco, com versão fixada no `package-lock.json`.

---

## Bloco 1: abre, grava e lê (sem Vite)

Modelo: sonnet, high. Regras: `RN-01`, `RN-11`. Dependências de desenvolvimento: `wrangler@4.177.0`, `@cloudflare/workers-types@5.20261217.1` (as da sonda).

**1.1 Worker da sala grava e lê.** Commit: `feat: sala grava e lê um dado`
- Criar `wrangler.sala.jsonc` (`name: goroseitv-sala`, `main: src/sala/worker.ts`, `compatibility_date: 2026-12-01`, binding `SALA` classe `Sala`, migração `v1` com `new_sqlite_classes`), `src/sala/worker.ts`, `src/sala/sala.ts`, `src/sala/tsconfig.json` (tipos `@cloudflare/workers-types`).
- `Sala` cria as tabelas `meta(chave TEXT PRIMARY KEY, valor TEXT)` e `contagem(nome TEXT PRIMARY KEY, total INTEGER)`, com `meta.esquema = 1`. Cada WebSocket aceito soma 1 em `contagem.aberturas`.
- `GET /api/saude` responde `{ok:true, versao, esquema, aberturas}` lendo o banco. `/api/ws` exige `Upgrade: websocket` (senão 426) e `Origin` igual à origem do endereço (senão 403). O resto é 404.
- Ajustar `tsconfig.json` (`lib: ["ES2023"]`, incluir só `src/regras` e `vitest.config.ts`; se os tipos do Vitest pedirem DOM, dar a ele um tsconfig próprio), `package.json` (`tipos` roda cada tsconfig), `biome.json` (incluir `functions/**`, `provas/**`, `scripts/**`) e `.dependency-cruiser.cjs`: `src/app` não importa `src/sala` e vice-versa; `src/regras` segue pura.

**1.2 Pages na frente.** Commit: `feat: página lê a sala pelo Pages`
- Criar `wrangler.jsonc`, `functions/api/[[rota]].ts` e `functions/tsconfig.json`. A função só repassa o pedido a `env.SALA.get(env.SALA.idFromName('unica')).fetch(request)`.
- Criar `publico/_routes.json` (`include: ["/api/*"]`, para arquivo estático não gastar cota), `publico/index.html` e `publico/abre.js`: página mínima que abre o WebSocket, lê `/api/saude` e mostra "aberturas: N". É provisória e sai no bloco 5. Nesta etapa, `npm run build` só copia `publico/` para `dist/site`.

**1.3 Rodar local e provar.** Commit: `test: sala local grava e lê`
- Criar `scripts/local.mjs`, exportando `subir({pasta, porta, estado, registro})` e `parar()`. Sobe dois processos com `process.execPath` e `node_modules/wrangler/bin/wrangler.js`: `dev -c wrangler.sala.jsonc --port <porta+1> --persist-to <estado>` e `pages dev <pasta> --port <porta> --persist-to <estado>`, com `--inspector-port` diferente em cada um. Espera `/api/saude` responder. No Windows, encerra a árvore com `taskkill /T /F /PID`.
- As provas usam porta livre, `estado` temporário e `WRANGLER_REGISTRY_PATH` temporário, para não se misturarem com o site aberto em `npm run dev`.
- Criar `provas/vitest.config.ts` (arquivos `provas/**/*.prova.ts`, um por vez, 60 s) e `provas/servidor.prova.ts`. Comandos novos: `build`, `dev` (porta 8787), `provas`. Acrescentá-los em Comandos do `CLAUDE.md`.

**Pronto quando:** `npm run provas` mostra que (a) a página responde 200 pelo Pages; (b) duas aberturas somam 2; (c) depois de derrubar e subir com o mesmo `estado`, o número continua; (d) origem diferente recebe 403.

---

## Bloco 2: regras de quem entra

Modelo: sonnet, high. Só `src/regras/`, sem dependência nova. Regras: `RN-02`, `RN-12`, `RN-13`.

**2.1 Apelido.** Commit: `feat: regra do apelido`. Arquivos: `src/regras/apelido.ts` e `.test.ts`.
- `limparApelido(texto: string): string | null`, nesta ordem: NFC; tira controles, quebras de linha, `\p{Cf}` (menos o U+200D entre dois emojis) e brancos disfarçados (U+3164, U+115F, U+1160, U+FFA0, U+2800); no máximo 2 `\p{M}` seguidos; junta espaços e apara; corta em 20 grafemas com `Intl.Segmenter` e em 256 unidades UTF-16 sem partir grafema. Vazio devolve `null`.
- Casos: `LEOAAAAAAAAAAAO`, `xX_NinaGamer_Xx`, 20 e 21 letras W, `Jô`, `🎮🔥 Téo 🌽`, família 👨‍👩‍👧 contando 1, bandeira 🇧🇷, `1️⃣`, árabe, tailandês, zalgo, só espaços, só invisíveis, U+202E, `<img onerror>` mantido como texto, um "grafema" de 5 mil caracteres ligados por U+200D.

**2.2 Mensagens.** Commit: `feat: regra das mensagens`. Arquivos: `src/regras/protocolo.ts` e `.test.ts`.
- `lerDoNavegador(texto: string): Mensagem | null` valida tipo, campos e tamanhos: texto até 65.536 caracteres, `vendo` até 4, `conexao` e ids `^[A-Za-z0-9-]{1,36}$`, `descricao.type` `offer` ou `answer`. Campo desconhecido é descartado, não repassado.
- `lerDaSala(texto)` valida o outro sentido. Constantes dos códigos de fechamento aqui.
- Casos: JSON quebrado, `null`, lista no lugar de objeto, `__proto__`, número onde é texto, tamanho no limite e um acima.

**2.3 Entrar, fila e sair.** Commit: `feat: regra da sala de dez`. Arquivos: `src/regras/sala.ts` e `.test.ts`.
- `entrar(sala, {id, apelido, aparelho, agora})`: até 10 em `fase:'sala'`; do 11º ao 20º, `fase:'fila'`; depois, recusa `sem-lugar`.
- `sair(sala, id)`: tira a pessoa, tira o id dela do `vendo` de todos e promove o primeiro da fila. `trocarApelido(sala, id, apelido)`.
- Casos: nome repetido permitido; 10º entra e 11º espera; sair alguém promove na ordem de chegada; sair quem está na fila não promove ninguém; sair duas vezes não muda nada.

**Pronto quando:** os testes dos três arquivos passam e cada caso acima tem um teste com nome em português.

---

## Bloco 3: regras de quem vê quem (ÁREA CRÍTICA)

Modelo: sonnet, high. Só `src/regras/`. Regras: `RN-03`, `RN-04`, `RN-11`, `RN-13`, `RN-16`, `RN-17`.

**3.1 Transmitir e assistir.** Commit: `feat: regra de transmitir e assistir`. Arquivos: `src/regras/transmissao.ts` e `.test.ts`.
- `transmitir(sala, id, {som, agora})`: recusa `celular` e quem está na fila. Repetir não muda o `desde`. `parar(sala, id)` limpa o `vendo` de todos.
- `assistir(sala, id, vendo)`: troca a lista inteira; descarta a própria pessoa, repetidos e quem não está no ar; no máximo 4. Lista vazia é válida (aba escondida).
- `visaoPara(sala, id): Visao`, como no contrato. A plateia de outro e a lista de conectados nunca aparecem.

**3.2 Quem troca sinais com quem.** Commit: `feat: regra de quem troca sinais`. Arquivos: `src/regras/sinais.ts` e `.test.ts`.
- `podeSinalizar(sala, {de, para, conexao})`: verdadeiro só se os dois estão em `fase:'sala'` e um está no ar **e** o outro o tem em `vendo` com a **mesma** `conexao`. Qualquer outra coisa é falso.
- Casos: os dois sentidos; dois espectadores entre si; dois transmissores que não se assistem; conexão antiga; alguém da fila; para si mesmo; id que não existe; depois de `parar`; depois de `assistir([])`.

**3.3 Quem sumiu e o que abrir.** Commit: `feat: regra de quem sumiu e do que abrir`. Arquivos: `src/regras/vida.ts`, `src/regras/escolha.ts`, `src/regras/conexoes.ts`, com testes.
- `vida.ts`: `sumidos(presencas: {id, ultimoSinal}[], agora)`: 45 s sem sinal. Ligação que não mandou `entrar` cai em 15 s.
- `escolha.ts` (o que esta pessoa vê): ao entrar com alguém no ar, abre a transmissão mais antiga; se a única vista acabar e houver outra, abre a mais antiga; `ver` troca; `junto` soma até 4; `tirar` só com 2 ou mais; quem transmite sozinho vê a própria tela grande; `maior` e `menor` alternam a própria tela. Aba escondida: pede `[]` e, ao voltar, pede de novo o que estava.
- `conexoes.ts`: `diferenca(atuais, desejadas)` por `id` + `conexao`, devolve `{abrir, fechar}`. Serve aos dois lados do vídeo.

**Pronto quando:** testes verdes, incluindo um que sorteia 2.000 sequências de ações (semente fixa) e confere sempre: no máximo 10 na sala; ninguém assiste a quem não está no ar; `podeSinalizar` falso para todo par sem `vendo`; `visaoPara` de quem não transmite tem `plateia` vazia.

---

## Bloco 4: a sala funciona no servidor (ÁREA CRÍTICA)

Modelo: sonnet, high. Arquivos: `src/sala/sala.ts`, `src/sala/presenca.ts`, `provas/cliente.ts` (cliente de teste com o WebSocket do Node), `provas/sala.prova.ts`. Regras: `RN-02`, `RN-11`, `RN-12`, `RN-13`.

**4.1 Entrar e receber o retrato.** Commit: `feat: entrar na sala pelo servidor`
- API de hibernação (`ctx.acceptWebSocket`). O estado de cada pessoa mora em `serializeAttachment` (até 2 KB); a `Sala` é remontada dos sockets a cada evento. Nada de sala em variável que some ao hibernar.
- Evento: ler, `lerDoNavegador`, aplicar a regra, gravar os anexos que mudaram, mandar a cada um a sua `visaoPara`, só se mudou. Inválida fecha com `4000`; fila recebe `cheia`. `limparApelido` roda no servidor também.
- No máximo 40 sockets abertos; acima disso, 503.

**4.2 Repassar sinais.** Commit: `feat: sinais só entre quem assiste e quem transmite`
- Só depois de `podeSinalizar`. Recusado é descartado em silêncio, porque corrida ao sair é normal. Nunca registrar SDP, candidato, IP nem apelido em log.

**4.3 Sair, fechar e sumir.** Commit: `feat: quem fecha ou some sai da sala`
- `webSocketClose` e `webSocketError` limpam o anexo **antes** de montar a sala nova (o socket que fecha ainda aparece em `getWebSockets()`) e avisam os outros.
- `setWebSocketAutoResponse('p','q')` e um `alarm` a cada 15 s enquanto houver socket: usa `getWebSocketAutoResponseTimestamp` (ou `desde`, se nulo) e `sumidos()`; fecha com `4002` e trata como saída na hora, sem esperar o evento. Sem sockets, não reagenda.
- Os tempos vêm de `env` com padrão 45/15 s; a prova usa 3/1 s por `--var`.

**Pronto quando:** `npm run provas` cobre, pelo Pages local: 4 entram só com apelido; o 11º espera e entra sozinho; sinal legítimo chega com `de` certo mesmo se o cliente mentir; espectador para espectador, conexão antiga e fila não chegam; fechar o socket tira a transmissão dos outros em até 2 s; cliente que para de mandar `p` cai; quem só assiste nunca recebe plateia.

---

## Bloco 5: Vite, entrada e sala vazia

Modelo: sonnet; 5.1 pode ser haiku, low. Regras: `RN-01`, `RN-02`, `RN-12`. Dependências: `vite@8.4.6` (já está no lock pelo Vitest), `@fontsource-variable/lexend`, `playwright-core` (usa o Chrome instalado, `channel: 'chrome'`; não baixa navegador).

**5.1 Vite e estilos.** Commit: `chore: Vite com os estilos aprovados`
- Criar `vite.config.ts` (`root: src/app`, `publicDir: ../../publico`, saída `dist/site`; com `--mode demo`, saída `dist/demo`), `src/app/index.html`, `src/app/principal.ts`, `src/app/tsconfig.json` (DOM). Apagar `publico/index.html` e `publico/abre.js`. Scripts `build` e `build:demo`.
- `src/app/estilos/`, copiando só a variação escolhida:

| Arquivo | De `design/visualizador/` |
|---|---|
| `base.css` | `moldura.css` linhas 2 e 4; `r1.css` linhas 1 a 10; `html, body` e `#toast` de `design/prototipo.css` |
| `entrada.css` | `r2.css`, regras `.E` e `.E1` |
| `sala.css` | `r3.css` linhas 1 a 31 e 57, com `.video img` virando `.video video` |
| `vazia.css` | `r4.css`, `.N` e `.N2`; ajustes `.N2` de `prototipo.css` |
| `avisos.css` | `r6.css`, `.G` e `.CH1` |
| `antes.css` | `r9.css`, `.T` e `.AN1`; ajustes `.AN1` de `prototipo.css` |
| `noar.css` | `r11.css` linhas 1 a 8 e 15 a 19 |
| `apelido.css` | `r16.css`, `.NV` e `.NV1` |

- `design/visualizador/figuras.png` vai para `src/app/imagens/`. Lexend embutida, sem Google Fonts. Cores como no `design/DESIGN.md`.
- `publico/_headers`: `Content-Security-Policy` com `default-src 'self'; connect-src 'self'; worker-src 'self'; img-src 'self' data:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`, mais `Referrer-Policy: no-referrer` e `X-Content-Type-Options: nosniff`. No build demo, `frame-ancestors 'self'`.

**5.2 Ligação com a sala.** Commit: `feat: navegador ligado à sala`
- `src/app/rede/ligacao.ts`: abre `/api/ws`, manda `entrar`, entrega mensagens validadas, volta com espera de 1, 2, 4, 8 e 10 s e reanuncia a transmissão se a captura segue viva. Não insiste em `4000` nem `4009`. `pagehide` fecha o socket; `pageshow` com `persisted` reabre.
- `src/app/rede/relogio.worker.ts`: o tique de 15 s do `p` vem de um Worker, porque o Chrome segura os timers de aba escondida por até 1 min e a pessoa cairia da sala.
- Durante a queda o vídeo direto continua. Só a visão nova da sala abre ou fecha conexões.

**5.3 Entrada, ninguém no ar e sala cheia.** Commits: `feat: tela de entrada`, `feat: sala vazia e cheia`, `feat: trocar apelido`
- `src/app/telas/entrada.ts` (R2 A, sem senha), `vazia.ts` (R4 B), `cheia.ts` (R6 A), `apelido.ts` (R16 A, sem "Área do dono"), `src/app/telas/pecas.ts` (ícones de `r1.js`, marca, toast, encolher nome até 28 px).
- Apelido em `localStorage`, chave `goroseitv.apelido`; se o navegador bloquear, segue só na memória. Quem já tem apelido entra direto na sala.
- Apelido só por `textContent`, `value` e `title`. Proibido `innerHTML` com dado de pessoa.
- Modo demo, parte 1 (`src/app/demo/cenas.ts`): `?cena=vazia|cheia|entrada|queda` e `&nome=w|jo|emoji|leo|nina` mostram telas com dados falsos, sem servidor. Carregado por `import()` dentro de `if (import.meta.env.MODE === 'demo')`.
- `provas/navegador.ts` abre o Chrome sem janela, com contextos separados; `provas/entrada.prova.ts`.

**Pronto quando:** as provas mostram 4 contextos abrindo `/` e chegando à sala só com apelido, sem nada no endereço; recarregar não pergunta de novo; trocar apelido funciona; `<img src=x onerror=...>` aparece como texto; 11º vê 10/10 e entra quando alguém sai; cada cena com os 5 nomes em 1280x720 e 390x844 sem rolagem nem sobreposição. `dist/site` não contém as palavras `cenas`, `falso` nem `__prova`.

---

## Bloco 6: vídeo direto entre as pessoas

Modelo: sonnet, high. Regras: `RN-03`, `RN-04`, `RN-05`, `RN-11`, `RN-13`. Sem dependência nova.

**6.1 Fontes e quem transmite.** Commits: `feat: fonte de vídeo falsa do demo`, `feat: transmitir direto para cada um`
- `src/app/video/fonte.ts`: interface `Fonte` e `telaDoNavegador()`, com `getDisplayMedia` em até 1920x1080 a 60, **`audio: false`**, `selfBrowserSurface: 'exclude'`. Cancelar não é erro: volta à sala. O `ended` da faixa equivale a Parar.
- `src/app/demo/fonte-falsa.ts`: canvas 1280x720 a 30 fps com jogo inventado em movimento e uma faixa de cor fixa por fonte (`?falso=moba|tiro|corrida|fazenda`), para a prova saber de quem é a imagem.
- `src/app/video/sdp.ts` (com teste): início de bitrate em 4.000 kbps só nos codecs de vídeo. `src/app/video/comum.ts`: cria a `RTCPeerConnection`, com STUN no site e `iceServers: []` no demo.
- `src/app/video/transmissor.ts`: a cada visão, usa `diferenca()` sobre a `plateia`; uma conexão por espectador; H.264 High primeiro e os demais codecs de reserva; teto de 12 Mbps e 60 fps; `maintain-resolution` depois de conectar. Sem plateia, nenhuma conexão e nada enviado.

**6.2 Quem assiste.** Commit: `feat: assistir mais de uma transmissão`
- `src/app/video/espectador.ts`: uma conexão por item de `vendo`, com os sinais dela tratados em fila. Estados `conectando`, `vendo`, `falhou`. Falha: conexão `failed` ou 15 s sem o primeiro quadro; tenta de novo sozinho uma vez, com `conexao` nova, depois mostra o botão. Sinal de conexão antiga é ignorado.
- `visibilitychange`: escondida por 2 s manda `assistir []`; ao voltar, pede de novo.

**6.3 Provar o vídeo.** Commit: `test: vídeo entre quatro navegadores`. Arquivo: `provas/video.prova.ts`.
- O build demo expõe `window.__prova` com estado, conexões abertas, bytes enviados e tamanho recebido. Uma página de apoio simples basta: as telas vêm no bloco 7.

**Pronto quando:** a prova mostra (a) 2 transmissores e 2 espectadores, cada espectador com 2 vídeos, `totalVideoFrames` subindo e a cor certa em cada um; (b) esconder a aba de um espectador zera o envio para ele em até 4 s, e voltar traz a imagem; (c) com o bitrate forçado a 300 kbps por `?teto=300`, a largura recebida continua 1280 (`RN-05`); (d) sem plateia, zero conexões; (e) nenhuma mensagem ao servidor passa de 64 KB nem leva vídeo.

---

## Bloco 7: as telas da sala

Modelo: sonnet. Regras: `RN-03`, `RN-04`, `RN-06`, `RN-16`, `RN-17`. Arquivos em `src/app/telas/` e `src/app/demo/cenas.ts`.

**7.1 Assistir.** Commits: `feat: sala com um ou mais vídeos`, `feat: controles somem parados`
- `assistir.ts` (R3 A): de 1 a 4 vídeos, miniaturas dos outros no ar, ver, `+`, fechar este, tela cheia, copiar link, "Não consegui conectar" com Tentar de novo, faixa "Sem conexão. Tentando voltar…".
- O elemento `<video>` de cada pessoa é mantido entre redesenhos; recriar faz piscar. Imagem sempre `contain`. Vídeos `muted`, com aviso curto "Sem som" ao lado do nome (`RN-06`). Botões de som não aparecem nesta fase.
- Miniatura de quem não está sendo visto: último quadro visto por esta pessoa ou, se não houver, fundo escuro com o nome. Imagem ao vivo ali contrariaria a `RN-04`.
- Controles somem em 2,5 s, também sem mouse mexido e depois de clique; só foco de teclado ou balão aberto seguram. Escondidos, não recebem clique.

**7.2 Você no ar.** Commits: `feat: antes de transmitir`, `feat: balões de quem está no ar`
- `antes.ts` (R9 A), só na primeira vez (`goroseitv.visto`). O clique do botão chama `getDisplayMedia` direto, sem `await` antes, senão o navegador recusa.
- `noar.ts` (R11 A): balões "N assistindo" (lista só com mouse ou foco), "Sem som" (informa, não é botão) e Parar. Sem balão de qualidade. Própria tela pequena ou grande; sozinho no ar, grande. "Você saiu do ar" com Transmitir de novo.

**7.3 Celular só assiste.** Commit: `feat: celular só assiste`
- `src/regras/aparelho.ts` (com teste): é `celular` sem `getDisplayMedia`, com `userAgentData.mobile` ou com agente Android, iPhone ou iPad. Transmitir, antes e balões não existem no celular; sala vazia mostra "Chamar os amigos".

**Pronto quando:** `provas/telas.prova.ts` cobre ver, `+`, fechar, tela cheia, controles sumindo e voltando, plateia só para quem transmite, e celular sem nenhum "Transmitir" no DOM. Cenas `um`, `dois`, `tres`, `quatro`, `falhou`, `queda`, `noar` e `noar-so` com os 5 nomes em 1280x720 e 390x844, sem corte da imagem nem nome cobrindo botão. Prints comparados pelo agente com `design/prototipo.html` nas mesmas situações.

---

## Bloco 8: quatro pessoas num PC só

Modelo: sonnet. Regras: as três dos critérios. Arquivos: `src/app/demo/quatro.html`, `src/app/demo/quatro.ts`, `provas/fase-1.prova.ts`, `scripts/demo.mjs`, `docs/provas/fase-1/`.

**8.1 Página dos quatro.** Commit: `feat: demo com quatro pessoas numa página`
- `quatro.html` (só no build demo) tem quatro quadros, cada um uma pessoa de verdade na sala local: `/?pessoa=Kaio&falso=moba`. Com `pessoa`, o apelido fica só na memória, para um quadro não trocar o do outro. Botões por quadro: fechar a aba, esconder, reabrir.
- `npm run demo`: faz o build demo, sobe o servidor local e abre `http://127.0.0.1:8787/quatro.html`. Não usa internet nem conta.

**8.2 Prova dos critérios.** Commit: `test: critérios da fase 1`

| Critério | Prova automática em `provas/fase-1.prova.ts` |
|---|---|
| 4 pessoas, mesmo endereço, só apelido | 4 contextos sem nada em comum abrem exatamente `/`, digitam o apelido e chegam à sala; nenhum pedido de senha, conta ou código |
| Duas transmissões lado a lado | 2 transmitem; os outros 2 usam `+`; os dois `<video>` estão visíveis, sem se sobrepor, de mesma altura, com quadros subindo e a cor de cada fonte |
| Fechar a aba tira a transmissão | `page.close()` num transmissor: some dos outros três em até 2 s e o segundo vídeo continua. Repetir matando o processo do Chrome: some em até 60 s |

- Prints de cada critério em `docs/provas/fase-1/`, só com nomes e jogos inventados.

**8.3 Captura de verdade, neste PC.** Sem commit, a menos que ache defeito.
- Com `npm run build && npm run dev`, o agente abre o site no Chrome, compartilha uma janela de teste e assiste numa segunda janela. Confere: a janela escolhida aparece, sem som; o "Parar de compartilhar" do navegador tira do ar. Antes, conferir que não há partida em andamento.

**Pronto quando:** `npm run provas` passa 3 vezes seguidas e os prints existem. Só então marcar os critérios no topo e no `docs/PROJETO.md`.

---

## Bloco 9: fechar a fase

**9.1 Agente `cliente`** no `npm run demo` e no site local: graves e médios corrigidos, cada um com teste que falha antes. Até 3 rodadas. Leves vão para `docs/depois.md`.

**9.2 Revisão externa da área crítica** ("quem pode trocar sinais com quem"): `/security-review` e `.revisao.md` com `src/regras/sala.ts`, `transmissao.ts`, `sinais.ts`, `protocolo.ts`, `src/sala/` e `functions/`. Status `ESPERANDO_DONO`. Obrigatória antes do push de fim de fase e de publicar.

**9.3 Roteiro do dono, 5 minutos:** `npm run demo`, ver os quatro, pôr dois lado a lado, fechar um; depois `npm run dev` e transmitir uma janela sua. Retorno em lista: errado, sobrando, faltando.

---

## Publicação (separada, não trava nenhum bloco)

**Só com ok do dono, e depois da prova com o amigo,** porque criar o projeto no Pages já registra `goroseitv.pages.dev`. Seguir `~/.claude/skills/projeto-do-zero/fases/publicar.md`. Modelo: sonnet, high.

1. Conferir nas páginas oficiais os limites do plano grátis de Workers, Pages e Durable Objects e o que acontece ao passar; mostrar o custo ao dono, hoje e com 10 vezes mais uso. Cartão pedido em qualquer passo: parar.
2. Dois ambientes com bancos separados: Worker `goroseitv-sala` para produção e `goroseitv-sala-teste` para o `preview` do Pages (`env.preview` no `wrangler.jsonc`).
3. Publicar o Worker **antes** do Pages, senão o binding não acha o `script_name`. Primeiro em teste, depois em produção.
4. Provar a volta: duas versões no teste, voltar à primeira, conferir `/api/saude`. Anotar os comandos em `docs/operacao.md`. Backup: nesta fase o banco só tem uma contagem, nada a guardar.
5. No ar: `/api/saude` com a versão nova, entrar com 4 abas, origem estranha recusada, `dist/demo` não publicado, log sem erro e sem dado de pessoa.

## Riscos

- **Quatro navegadores e até 6 codificações no mesmo PC** podem ficar lentos. O demo usa 720p a 30. Se a prova oscilar, medir antes de mexer em tempo limite; nunca trocar "quadros subindo" por "elemento existe".
- **Wrangler local em dois processos** foi provado na fase 4, mas o binding depende do registro local. Falhou no bloco 1: testar `pages dev -c wrangler.jsonc -c wrangler.sala.jsonc` antes de outra saída.
- **12 Mbps fixos por pessoa:** com mais de uns 6 assistindo, passa dos 90 Mbps medidos no dono. O WebRTC reduz sozinho, mas dividir direito é a fase 2 (`RN-15`).
- **Sem servidor de repasse,** alguns pares de rede não conectam. A tela diz isso e oferece tentar de novo.
- **Sumiço sem fechar** (PC desligado) leva até 60 s para sair da lista; o vídeo para antes.

## Dúvidas que só o dono resolve

Nenhuma trava os blocos 1 a 8. Entre parênteses, o que será feito sem resposta.

1. Miniatura de quem está no ar e você não está vendo: nome sobre fundo escuro ou último quadro visto está bom? Imagem ao vivo gastaria o upload do amigo e contraria a `RN-04`. (Sim.)
2. Esta fase sai sem som nenhum, com o aviso "Sem som", e o som chega na fase 2 com o ajudante. Pode ser? (Sim.)
3. A prova de 10 min com o amigo continua na sonda, ou espera este app, num endereço provisório? O provisório também precisa do seu ok. (Na sonda.)
