# Depois

- Animação 3D com tema de League of Legends na tela "Ninguém no ar". Conferir antes as regras da Riot para uso de personagens e arte por fãs.


## Leves da fase 1

Do teste de cliente de 01/01/2027. Não travam o uso.

- Conexão demorando é só tela preta, sem "conectando", por cerca de 30 a 40 s. Não contraria o plano (6.2): são 15 s sem primeiro quadro, uma nova tentativa de mais 15 s e então o botão "Tentar de novo", como o teste de `espectador.ts` cobre; o plano não pede texto durante a espera. Falta decidir o que mostrar.
- O servidor local das provas falhou ao subir duas vezes em muitas rodadas (45 s sem responder; `SQLITE_BUSY`). Passou ao repetir.
- Em tela cheia com um vídeo, o aviso "Link copiado" do botão Copiar link não aparece: o aviso fica fora do elemento em tela cheia.

## Provas que oscilam

- 02/01/2027, na rodada inteira: CPU do ajudante mandando som deu 2,7% (limite 2%) e a volta da banda ficou em 16,4 de 19,1 Mbps em 60 s. As duas passaram ao repetir só os dois arquivos.
