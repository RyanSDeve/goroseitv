# goroseitv

Rascunho: só fecha depois da prova do ponto a ponto entre duas internets e do uso do rascunho das telas.

## Problema e objetivo

No Discord a imagem sai borrada, com fps baixo e atraso, e melhorar exige Nitro. O grupo quer um link fixo: quem transmite clica uma vez e está no ar, quem assiste só abre. Grátis, com a melhor imagem que a banda permitir. A voz continua no Discord.

**Usuário:** o dono e os amigos, 3 ou 4 assistindo a cada transmissão, 5 a 15 horas por semana somadas. No PC (outro monitor ou tela cheia) e no celular, este só para assistir. Chrome, Brave, Opera e Firefox (este, para assistir).

## Regras de negócio

- `RN-01` Existe uma sala só e um endereço só. Ninguém cria sala nem conta. O endereço nunca muda nem leva chave.
- `RN-02` Na primeira vez a pessoa digita um apelido, que fica salvo no navegador.
- `RN-03` Várias pessoas podem transmitir ao mesmo tempo. Cada um escolhe o que vê, uma ou mais, lado a lado.
- `RN-04` Só se envia o vídeo que está na tela de alguém. Aba escondida ou vídeo fechado para de receber, para aliviar o PC e o upload de quem transmite.
- `RN-05` Quando a internet aperta, a imagem perde detalhe mas mantém o tamanho. Reduzir a resolução não: nos testes ela não voltava.
- `RN-14` Se a captura cair abaixo de 10 fps, quem transmite é avisado de que o jogo pode estar minimizado, e quem assiste vê que a imagem parou.
- `RN-06` A voz do Discord não pode ser duplicada. O site prefere o som só do jogo. Se só houver som do sistema, avisa do eco e quem transmite escolhe na hora: com som ou sem som. Transmissão sem som é avisada a todos.
- `RN-07` Senha começa desligada. O dono pode ligar, trocar e desligar.
- `RN-08` Ligar ou trocar a senha derruba na hora todas as conexões, inclusive o vídeo, e invalida o acesso salvo de quem está fora.
- `RN-09` Quem acerta a senha entra e não digita de novo naquele navegador, até ela mudar.
- `RN-10` Tentativas erradas de senha têm limite, porque ela será curta e falada no Discord.
- `RN-11` O vídeo vai direto de quem transmite para cada espectador. Por servidor só passam os sinais. Sem cota e sem limite de horas.
- `RN-12` No máximo 10 pessoas na sala.
- `RN-13` Parar, fechar a aba ou cair tira a transmissão da sala.

## Inventário de telas

| Tela | Para que serve | Mostra | Não mostra |
|---|---|---|---|
| Entrada | entrar na primeira vez | apelido; senha, se estiver ligada | cadastro, lista de quem está na sala |
| Sala | assistir | transmissões no ar, um ou mais vídeos lado a lado, som de cada um, tela cheia, copiar link, botão Transmitir | chat, voz |
| Transmitindo | controlar o que está no ar | prévia pequena e muda, quem assiste, qualidade, saúde do envio, com ou sem som, Parar | ajustes técnicos à primeira vista |
| Dono | proteger a sala | ligar, trocar e desligar a senha | histórico de quem assistiu |

## Integrações

- **Essencial:** vídeo ponto a ponto (WebRTC), provado só dentro do PC do dono. Captura de tela no navegador, não provada com jogo.
- **Hospedagem e sinais:** Cloudflare Worker e Durable Object no plano grátis. Realtime não é usado.
- **Opcional:** nenhuma.

## Áreas críticas

Senha da sala e acesso do dono, derrubada de todos, quem pode trocar sinais com quem.

## Fora do escopo

Chat, voz, gravação, contas, várias salas, lista pública, transmitir pelo celular, app instalado, comando no Discord.

## O que eu assumi

- O dono entra na tela Dono com um segredo próprio, guardado na Cloudflare e diferente da senha da sala.
- Com a senha desligada, quem descobrir o endereço entra e pode assistir ou transmitir. Não gera custo.
- Até 4 vídeos lado a lado, com o som de um por vez.
- Com alguém no ar, o vídeo abre sozinho ao entrar.
- Dá para assistir aos outros enquanto transmite.
- Quem transmite escolhe entre jogo (fluido) e texto ou estratégia (nítido).
- Transmissão sem espectador não é encerrada sozinha: sem ninguém, nada é enviado.
- Padrão de 12 Mbps, no tamanho do monitor até 1920x1080 a 60 fps.

## Riscos

- **Upload:** 12 Mbps por espectador. Para 4 pessoas, uns 60 Mbps com folga; quem tiver menos escolhe uma qualidade menor. Só o do dono foi medido (90 Mbps).
- **Jogo:** com a placa no limite, o jogo perde uns 10% e o vídeo cai para 15 a 28 fps. Limitar o fps do jogo deixa folga. Falta medir num jogo real.
- **Conexão:** sem servidor de repasse, alguns pares de rede não conectam. Reforço possível: celular do dono como repetidor.
- **Privacidade:** na conexão direta, os participantes conseguem descobrir o IP um do outro.
- **Lado a lado:** cada vídeo a mais dobra o download de quem assiste.
- **H.265:** melhor imagem, mas pode não abrir em Brave, Opera ou celular. H.264 é o caminho seguro.
- **Som:** o Chrome talvez não isole o som do jogo.

## Fases do app

### Fase 1: sala de verdade
- [ ] 4 pessoas entram pelo mesmo endereço, só com apelido
- [ ] Duas transmissões ao mesmo tempo, vistas lado a lado
- [ ] Fechar a aba tira a transmissão da sala

### Fase 2: uso sem atrito
- [ ] Do link ao ar em menos de 10 segundos
- [ ] Desligar e ligar o Wi-Fi reconecta sozinho
- [ ] Som do sistema avisa do eco e deixa escolher sem som
- [ ] Assistir no celular funciona

### Fase 3: senha e proteção
- [ ] Trocar a senha derruba o vídeo de todos em até 2 segundos, e acesso salvo antigo é recusado
- [ ] Quem acertou a senha volta sem digitar
- [ ] Tentativas em excesso são recusadas
- [ ] Sem acesso válido, ninguém troca sinais nem recebe vídeo
- [ ] O segredo do dono não aparece no site nem na rede de outra pessoa
