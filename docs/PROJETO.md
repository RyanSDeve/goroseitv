# goroseitv

Rascunho: só fecha depois da prova do ponto a ponto entre duas internets e do uso do rascunho das telas.

## Problema e objetivo

No Discord a imagem sai borrada, com fps baixo e atraso, e melhorar exige Nitro. O grupo quer um link fixo: quem transmite clica uma vez e está no ar, quem assiste só abre. Grátis, com a melhor imagem que a banda permitir. A voz continua no Discord.

**Usuário:** o dono e os amigos, 3 ou 4 assistindo a cada transmissão, 5 a 15 horas por semana somadas. No PC (outro monitor ou tela cheia) e no celular, este só para assistir. Chrome, Brave, Opera e Firefox (este, para assistir).

## Regras de negócio

- `RN-01` Existe uma sala só e um endereço só. Ninguém cria sala nem conta. O endereço nunca muda nem leva chave.
- `RN-02` Na primeira vez a pessoa digita um apelido, que fica salvo no navegador. Até 20 caracteres, contando emoji como um. Vale qualquer letra, símbolo e emoji; o site tira quebra de linha, caracteres invisíveis e acentos empilhados. Nome repetido é permitido. É sempre mostrado como texto, nunca como código. Dá para trocar depois, no botão com o apelido, no canto da sala.
- `RN-03` Várias pessoas podem transmitir ao mesmo tempo. Cada um escolhe o que vê, uma ou mais, lado a lado.
- `RN-04` Só se envia o vídeo que está na tela de alguém. Aba escondida ou vídeo fechado para de receber, para aliviar o PC e o upload de quem transmite.
- `RN-05` Quando a internet aperta, a imagem perde detalhe mas mantém o tamanho. Reduzir a resolução não: nos testes ela não voltava.
- `RN-14` Se a captura cair abaixo de 10 fps, quem transmite é avisado de que o jogo pode estar minimizado, e quem assiste vê que a imagem parou.
- `RN-15` Quem transmite escolhe só resolução (720p, 1080p, original), fps (30 ou 60) e com ou sem som, como no Discord. Vem marcado 1080p, 60 e com som, e fica salvo. O bitrate é automático: o site mede o upload, divide entre quem assiste e deixa folga para o jogo.
- `RN-16` Os controles da transmissão (quem assiste, som, qualidade, parar) aparecem em balões embaixo, só para quem está transmitindo. Ninguém vê os controles nem a plateia de outro. Clicando na própria tela, ela ocupa tudo, com os balões por cima e as outras transmissões pequenas embaixo; clicar numa delas volta. Sozinho no ar, já fica grande.
- `RN-17` Celular só assiste: nada de transmitir aparece nele.
- `RN-18` O dono entra com chave de acesso do aparelho (Windows Hello ou celular). O código do dono só serve para cadastrar aparelho. Só ele vê a área do dono.
- `RN-19` O dono vê quem está conectado, quem está inativo e o histórico de entradas, transmissões, senhas erradas e ações dele. Guarda 30 dias. Não guarda IP, imagem nem som.
- `RN-20` O dono pode remover pessoa, encerrar transmissão, tirar acesso salvo, trancar a sala, derrubar tudo, apagar o histórico e remover aparelho dele. Tudo é conferido no servidor.
- `RN-06` O som é sempre o do que está sendo transmitido: numa janela, só o do programa dela; na tela inteira, o do PC menos o Discord. A voz do Discord nunca vai. Quem dá esse som é o ajudante instalado; sem ele, a transmissão sai sem som. Não existe opção de mandar tudo junto. Transmissão sem som é avisada a todos.
- `RN-21` Modo LoL: quem transmite escolhe a tela inteira uma vez, e só vai a janela do LoL que estiver na frente (cliente ou partida), com o som do LoL. Com outra coisa na frente, quem assiste vê uma tela de espera. Precisa do ajudante. Não provado.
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
| Antes de transmitir | avisar na primeira vez | que o navegador vai pedir a janela, botão de escolher janela | escolha de qualidade, dica de janela sem bordas |
| Som | mandar o som do jogo sem o Discord | instalar o ajudante ou seguir sem som | opção de mandar tudo junto |
| Transmitindo | controlar o que está no ar | prévia e balões: quem assiste, som, qualidade, parar | os dados de outro transmissor |
| Dono: Agora | ver e controlar a sala | conectados, inativos, remover, encerrar transmissão | quem assiste quem |
| Dono: Histórico | saber o que aconteceu | entradas, transmissões, senhas erradas, ações do dono | IP, imagem |
| Dono: Segurança | proteger a sala | senha, trancar, derrubar tudo, aparelhos do dono | a senha atual |

## Integrações

- **Essencial:** vídeo ponto a ponto (WebRTC), provado só dentro do PC do dono. Captura de tela no navegador, não provada com jogo.
- **Hospedagem e sinais:** Cloudflare Pages, com o Durable Object num Worker à parte, no plano grátis. Realtime não é usado.
- **Opcional:** ajudante de som, programa pequeno para Windows. Tirar um programa do som e entregá-lo à página foi provado. O Chrome pede, uma vez, permissão para o site acessar o ajudante, e a tela de Som precisa avisar.

## Áreas críticas

Senha da sala e acesso do dono, derrubada de todos, quem pode trocar sinais com quem, quem comanda o ajudante de som (`ajudante/`) e quem volta como quem (`src/regras/retorno.ts`, `src/sala/`).

## Fora do escopo

Chat, voz, gravação, contas, várias salas, lista pública, transmitir pelo celular, app instalado (fora o ajudante de som), comando no Discord.

## O que eu assumi

- O código do dono é gerado na publicação, guardado na Cloudflare e trocável só por lá. Diferente da senha da sala.
- Sem contas, pessoa é o navegador dela. Remover ou tirar acesso não impede a volta com a senha desligada: quem barra de verdade é a senha nova ou a sala trancada.
- Com a senha desligada, quem descobrir o endereço entra e pode assistir ou transmitir. Não gera custo.
- Até 4 vídeos lado a lado, com o som de um por vez.
- Com alguém no ar, o vídeo abre sozinho ao entrar.
- Dá para assistir aos outros enquanto transmite.
- Transmissão sem espectador não é encerrada sozinha: sem ninguém, nada é enviado.
- Alvo de até 12 Mbps por espectador, no tamanho do monitor até 1920x1080 a 60 fps.

## Riscos

- **Upload:** 12 Mbps por espectador. Para 4 pessoas, uns 60 Mbps com folga; quem tiver menos escolhe uma qualidade menor. Só o do dono foi medido (90 Mbps).
- **Jogo:** com a placa no limite, o jogo perde uns 10% e o vídeo cai para 15 a 28 fps. Limitar o fps do jogo deixa folga. Falta medir num jogo real.
- **Conexão:** sem servidor de repasse, alguns pares de rede não conectam. Reforço possível: celular do dono como repetidor.
- **Privacidade:** na conexão direta, os participantes conseguem descobrir o IP um do outro.
- **Lado a lado:** cada vídeo a mais dobra o download de quem assiste.
- **H.265:** melhor imagem, mas pode não abrir em Brave, Opera ou celular. H.264 é o caminho seguro.
- **Ajudante de som:** é um programa a instalar. O Windows pode avisar que é desconhecido, porque não terá assinatura paga.

## Fases do app

### Fase 1: sala de verdade
- [x] 4 pessoas entram pelo mesmo endereço, só com apelido
- [x] Duas transmissões ao mesmo tempo, vistas lado a lado
- [x] Fechar a aba tira a transmissão da sala

### Fase 2: uso sem atrito
- [ ] Do link ao ar em menos de 10 segundos
- [ ] Desligar e ligar o Wi-Fi reconecta sozinho
- [ ] Com o ajudante, os amigos ouvem o jogo e não a própria voz; sem ele, a transmissão sai sem som
- [ ] Com o upload limitado de propósito, o bitrate se ajusta sozinho e volta
- [ ] Assistir no celular funciona
- [ ] Modo LoL: da fila à partida e de volta sem clicar em nada; com outra janela na frente, quem assiste vê a espera; o jogo não perde fps além do que já perde transmitindo a tela

### Fase 3: senha e proteção
- [ ] Trocar a senha derruba o vídeo de todos em até 2 segundos, e acesso salvo antigo é recusado
- [ ] Quem acertou a senha volta sem digitar
- [ ] Tentativas em excesso são recusadas
- [ ] Sem acesso válido, ninguém troca sinais nem recebe vídeo
- [ ] Sem a chave do dono, toda ação e leitura da área do dono é recusada
- [ ] Um agente tenta invadir o site já publicado (entrar sem senha, virar dono, ver vídeo alheio, derrubar a sala) e nenhuma falha importante fica aberta
- [ ] O segredo do dono não aparece no site nem na rede de outra pessoa
