# Depois

- Animação 3D com tema de League of Legends na tela "Ninguém no ar". Conferir antes as regras da Riot para uso de personagens e arte por fãs.


## Leves da fase 1

Do teste de cliente de 01/01/2027. Não travam o uso.

- Conexão demorando é só tela preta, sem "conectando", por cerca de 30 a 40 s. Não contraria o plano (6.2): são 15 s sem primeiro quadro, uma nova tentativa de mais 15 s e então o botão "Tentar de novo", como o teste de `espectador.ts` cobre; o plano não pede texto durante a espera. Falta decidir o que mostrar.
- Apelido com mais de 20 letras é cortado sem aviso.
- Trocar o apelido por só espaços fecha a caixa e mantém o antigo, sem avisar.
- Esc não cancela "Antes de começar"; só o botão Cancelar.
- Tela cheia não tem nome nem botão para sair; só Esc (no celular, o voltar do aparelho, não testado).
- O campo de apelido não ganha foco ao abrir o site.
- `quatro.html` (só o demo) vaza para o lado em 390 px e "Reabrir" fica fora do quadro.
- Quem está transmitindo e, numa reconexão, acha a sala e a fila lotadas (mais de 20 pessoas) vê "sala cheia" sem botão Parar, e a tela continua indo para quem já assistia; só a barra do navegador encerra. Achado lendo o código (`principal.ts`), não reproduzido.
- O servidor local das provas falhou ao subir duas vezes em muitas rodadas (45 s sem responder; `SQLITE_BUSY`). Passou ao repetir.
