// Rodadas 6 a 8: sala cheia (ideias novas), trancada (pedido do dono) e removido.
{
  const topo = () => `<div class="topo">${marca()}</div>`;
  const cores = [['Sala apagada', '#0d0506'], ['Poltrona', '#2a0d11'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']];
  const unica = { e: ['Situação', [['so', 'Única']]] };
  const CADEADO = '<svg class="cadeado" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="#0d0506"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const volta = '<button type="button" class="bt claro">Entrar de novo</button>';
  const cheia = 'Assim que alguém sair, você entra sozinho.';
  const tela = (id, cls, nome, premissa, html) => ({ id, cls: `G ${cls}`, nome, premissa, cores, tela: () => html });

  window.R6 = {
    id: 'r6', nome: 'Sala cheia, ideias novas', grupos: unica,
    variacoes: [
      tela('A', 'CH1', 'Dez de dez', 'No mesmo desenho da trancada, que você curtiu: os gorosei apagados no fundo e, no lugar do cadeado, a lotação enorme. Bate o olho e entende.', `<i class="figs fundo"></i>${topo()}<div class="centro"><b class="placar">10/10</b><h1>Sala cheia</h1><p>${cheia}</p></div>`),
      tela('B', 'CH2', 'Não cabe mais', 'Os cinco crescem e tomam a tela, ombro a ombro. Parece que eles mesmos ocuparam a sala toda.', `${topo()}<div class="centro"><h1>Não cabe mais ninguém</h1><p>A sala está com 10 pessoas. ${cheia}</p></div><i class="figs gigante"></i>`),
      tela('C', 'CH3', 'Ingresso esgotado', 'Um ingresso de cinema, grande, com a sessão esgotada e o canhoto avisando que a próxima vaga é sua.', `<i class="figs fundo"></i>${topo()}<div class="centro"><div class="ingresso"><div class="corpo"><h1>Sessão esgotada</h1><p>10 de 10 lugares ocupados.</p></div><div class="canhoto"><strong>A próxima vaga é sua</strong><span>Você entra sozinho.</span></div></div></div>`),
    ],
  };
  window.R7 = {
    id: 'r7', nome: 'Sala trancada', grupos: unica,
    variacoes: [
      tela('A', 'TR', 'Cadeado', 'Como você pediu: o cadeado com o motivo embaixo e, no lugar das poltronas, os gorosei meio apagados lá atrás.', `<i class="figs fundo"></i>${topo()}<div class="centro">${CADEADO}<h1>Sala trancada</h1><p>Ninguém novo entra agora. Quando destrancarem, você entra sozinho.</p></div>`),
    ],
  };
  window.R8 = {
    id: 'r8', nome: 'Removido pelos gorosei', grupos: unica,
    variacoes: [
      tela('A', 'RM1', 'Tribunal', 'Os cinco enormes, contra uma luz vermelha, olhando de cima atrás de uma bancada. Você está embaixo, ouvindo a decisão.', `<div class="luz"></div><i class="figs juizes"></i><div class="bancada"></div>${topo()}<div class="centro"><h1>Você foi removido pelos Gorosei</h1><p>Se foi sem querer, é só entrar de novo.</p>${volta}</div>`),
      tela('B', 'RM2', 'Votação', 'Cada um levanta a sua placa de "fora" e o placar aparece grande: cinco a zero. É a mais zoeira das três.', `${topo()}<div class="juri"><i class="figs"></i>${[11, 29, 49, 68, 86].map((x, i) => `<span style="left:${x}%;--giro:${[-7, 4, -3, 6, -5][i]}deg">Fora</span>`).join('')}</div><div class="centro"><h1>5 a 0</h1><p>Os Gorosei votaram: você foi removido.</p>${volta}</div>`),
      tela('C', 'RM3', 'Carimbo', 'Uma sentença: os cinco no telão vermelho e um carimbo de REMOVIDO batido por cima deles, "por ordem dos Gorosei".', `${topo()}<div class="telao"><i class="figs"></i><strong class="carimbo">Removido</strong></div><div class="centro"><h1>Por ordem dos Gorosei</h1><p>Se foi sem querer, é só entrar de novo.</p>${volta}</div>`),
    ],
  };
}
