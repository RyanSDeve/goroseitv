# Transmitir tela (nome provisório)

Rascunho: só fecha depois da prova da Cloudflare e do uso do rascunho das telas.

## Problema e objetivo

No Discord a imagem sai borrada, com fps baixo e atraso, e melhorar exige Nitro. O grupo quer um link fixo: quem transmite clica uma vez e está no ar, quem assiste só abre. Grátis, com a melhor imagem que a banda permitir. A voz continua no Discord.

**Usuário:** o dono e os amigos, 3 ou 4 assistindo a cada transmissão, 5 a 15 horas por semana somadas. No PC (outro monitor ou tela cheia) e no celular, este só para assistir. Chrome, Brave e Opera.

## Regras de negócio

- `RN-01` Existe uma sala só e um endereço só. Ninguém cria sala nem conta. O endereço nunca muda nem leva chave.
- `RN-02` Na primeira vez a pessoa digita um apelido, que fica salvo no navegador.
- `RN-03` Várias pessoas podem transmitir ao mesmo tempo. Cada um escolhe o que vê, uma ou mais, lado a lado.
- `RN-04` Só se puxa o vídeo que está na tela. Aba escondida ou vídeo fechado para de gastar cota.
- `RN-05` Quando a internet aperta, cai a nitidez e o fps se mantém.
- `RN-06` A voz do Discord não pode ser duplicada. O site prefere o som só do jogo. Se só houver som do sistema, avisa do eco e quem transmite escolhe na hora: com som ou sem som. Transmissão sem som é avisada a todos.
- `RN-07` Senha começa desligada. O dono pode ligar, trocar e desligar.
- `RN-08` Ligar ou trocar a senha derruba na hora todas as conexões, inclusive o vídeo, e invalida o acesso salvo de quem está fora.
- `RN-09` Quem acerta a senha entra e não digita de novo naquele navegador, até ela mudar.
- `RN-10` Tentativas erradas de senha têm limite, porque ela será curta e falada no Discord.
- `RN-11` Gasto do mês é estimado pelo bitrate máximo, para errar para cima. Aviso em 700 GB; em 900 GB não começa transmissão nova e as abertas param.
- `RN-12` No máximo 10 pessoas na sala.
- `RN-13` Parar, fechar a aba ou cair tira a transmissão da sala.

## Inventário de telas

| Tela | Para que serve | Mostra | Não mostra |
|---|---|---|---|
| Entrada | entrar na primeira vez | apelido; senha, se estiver ligada | cadastro, lista de quem está na sala |
| Sala | assistir | transmissões no ar, um ou mais vídeos lado a lado, som de cada um, tela cheia, copiar link, botão Transmitir | chat, voz |
| Transmitindo | controlar o que está no ar | prévia pequena e muda, quem assiste, qualidade, saúde do envio, com ou sem som, Parar | ajustes técnicos à primeira vista |
| Dono | proteger a sala | ligar, trocar e desligar a senha, gasto do mês | histórico de quem assistiu |

## Integrações

- **Essencial:** Cloudflare Realtime SFU, não provado. Captura de tela no navegador, não provada com jogo.
- **Opcional:** nenhuma.

## Áreas críticas

Segredo da Cloudflare, senha da sala e acesso do dono, derrubada de todos, limite de gasto, permissão das rotas de vídeo.

## Fora do escopo

Chat, voz, gravação, contas, várias salas, lista pública, transmitir pelo celular, app instalado, comando no Discord.

## O que eu assumi

- O dono entra na tela Dono com um segredo próprio, guardado na Cloudflare e diferente da senha da sala.
- Com a senha desligada, quem descobrir o endereço entra e pode transmitir. O limite de 900 GB contém o prejuízo.
- Até 4 vídeos lado a lado.
- Transmissão sem espectador não é encerrada sozinha: enviar não gasta cota.
- Padrão de 8 Mbps, no tamanho do monitor até 1920x1080 a 60 fps.

## Riscos

- **Cota:** com 4 assistindo a 8 Mbps, cada hora de transmissão gasta 14,4 GB. As 15 horas semanais dão cerca de 65 por mês, ou 936 GB: passa do bloqueio de 900. As 5 horas dão cerca de 312 GB.
- **Lado a lado:** cada vídeo a mais dobra o download de quem assiste.
- **H.265:** melhor imagem, mas pode não abrir em Brave, Opera ou celular. H.264 é o caminho seguro.
- **Cobrança:** a Cloudflare exige cartão e cobra US$ 0,05 por GB acima de 1.000. O alerta dela só avisa. O corte é o nosso, por contagem estimada.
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
- [ ] Sem acesso válido, toda rota de vídeo recusa
- [ ] Em 900 GB estimados, transmissão nova é recusada com mensagem clara
- [ ] O segredo da Cloudflare não aparece no site nem na rede
