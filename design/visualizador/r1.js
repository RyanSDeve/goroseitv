// Rodada 1: três direções da Sala. Mesmos dados em todas.
const GENTE = [
  { n: 'LEOAAAAAAAAAAAO', c: 'moba', t: '42 min' }, { n: 'Kaio', c: 'tiro', t: '8 min' }, { n: 'xX_NinaGamer_Xx', c: 'corrida', t: '1 h 15' }, { n: 'Téo', c: 'fazenda', t: '3 min' },
];
const EU = { n: 'Ryan', c: 'tiro', t: '12 min' };
const P = {
  som: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>', mudo: '<path d="M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5"/>', cheia: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>', tela: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 13V7.5M9.5 9.5 12 7l2.500 2.500"/>', gente: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18.500 14.500c2 .8 3 2.700 3.300 5.500"/>',
  parar: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', fps: '<path d="M4 18a9 9 0 1 1 16 0M12 14l4-5"/>',
};
const ic = (k) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>`;
const bt = (k, rot, cls = '', txt = '') => `<button class="bt ${cls}" ${txt ? '' : `aria-label="${rot}" title="${rot}"`}>${ic(k)}${txt}</button>`;
const jogo = (g, cls = '') => `<img class="${cls}" src="${CENAS[g.c]}" alt="Tela de ${g.n}">`;
const marca = () => '<div class="marca"><i class="figs"></i><b>goroseitv</b></div>';
const letra = (n) => `<span class="letra">${n[0]}</span>`;
const pilulas = () => `<div class="pilulas">${bt('gente', '', '', '2 assistindo')}${bt('som', '', '', 'Sem Discord')}${bt('fps', '', '', '1080p 60')}${bt('parar', '', 'parar', 'Parar')}</div>`;
const vendo = (e) => (e === 'dois' ? GENTE.slice(0, 2) : [e === 'eu' ? EU : GENTE[0]]);

const VARIACOES = [
  {
    id: 'A', nome: 'Luz da TV', premissa: 'Sala escura com a TV ligada. A imagem do jogo ilumina a parede em volta, e a cor muda com o que está passando. Os amigos ficam embaixo, num controle remoto só.',
    cores: [['Parede', '#0f1b1a'], ['Controle', '#1c2d2b'], ['Abajur', '#ffd257'], ['Texto', '#f2f5ee']],
    tela(e, a) {
      const cel = a === 'cel', vs = vendo(e);
      const tv = (g, i) => `<figure class="tv">${jogo(g, 'halo')}${jogo(g, 'q')}<figcaption>${g === EU ? 'Sua tela' : g.n}</figcaption>${g === EU ? pilulas() : `<div class="ctl">${bt(i ? 'mudo' : 'som', 'Som', i ? '' : 'on')}${bt('cheia', 'Tela cheia')}</div>`}</figure>`;
      const centro = e === 'vazio' ? '<div class="vazio"><i class="figs"></i><h1>Ninguém no ar</h1><p>Deixe aberto: o vídeo aparece sozinho.</p></div>' : `<div class="tvs n${vs.length}">${vs.map(tv).join('')}</div>`;
      const amigos = e === 'vazio' ? [] : GENTE.slice(0, e === 'um' ? 2 : 4);
      return `<div class="topo">${marca()}${bt('link', 'Copiar link')}</div>${centro}<div class="doca">${amigos.map((g) => `<button class="amigo ${vs.includes(g) ? 'on' : ''}">${jogo(g)}<span>${g.n}</span></button>`).join('')}${!cel && e !== 'eu' ? bt('tela', '', 'forte', 'Transmitir') : ''}${cel && e === 'vazio' ? bt('link', '', 'forte', 'Chamar os amigos') : ''}</div>`;
    },
  },
  {
    id: 'B', nome: 'Sessão da noite (escolhida)', premissa: 'Cinema. O jogo ocupa a tela inteira, de ponta a ponta, e quase nada fica por cima. O nome de quem transmite é o título do filme, e tudo some quando o mouse para. Nome comprido diminui até caber. Sem ninguém no ar, os cinco ficam na primeira fila, de frente para a tela.',
    cores: [['Sala apagada', '#0d0506'], ['Poltrona', '#2a0d11'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']],
    tela(e, a) {
      const cel = a === 'cel', vs = vendo(e);
      const outros = e === 'vazio' ? [] : GENTE.filter((g) => !vs.includes(g)).slice(0, e === 'um' ? 1 : 3);
      const fundo = e === 'vazio' ? '<div class="sessao"><div class="pano"><h1>Ninguém no ar</h1></div><i class="figs"></i></div>' : `<div class="filme n${vs.length}">${vs.map((g, i) => `<figure>${jogo(g)}<figcaption>${g === EU ? 'Sua tela' : g.n}</figcaption>${g === EU ? '' : `<div class="ctl">${bt(i ? 'mudo' : 'som', 'Som')}${bt('cheia', 'Tela cheia')}</div>`}</figure>`).join('')}</div>`;
      return `${fundo}<div class="topo">${marca()}<div class="dir">${bt('link', 'Copiar link')}${!cel && e !== 'eu' ? bt('tela', '', 'forte', 'Transmitir') : ''}</div></div>${e === 'eu' ? pilulas() : ''}${outros.length ? `<div class="proximos">${outros.map((g) => `<button>${jogo(g)}<span>${g.n}</span></button>`).join('')}</div>` : ''}${cel && e === 'vazio' ? `<div class="chama">${bt('link', '', 'forte', 'Chamar os amigos')}</div>` : ''}`;
    },
  },
  {
    id: 'C', nome: 'Estante', premissa: 'Uma estante de blocos arredondados, no jeito do Spotify. Cada amigo no ar é uma telinha viva ao lado, e transmitir é um bloco inteiro de cor, impossível de não achar.',
    cores: [['Noite', '#081320'], ['Bloco', '#12243a'], ['Ciano', '#36d6e7'], ['Texto', '#eef7fb']],
    tela(e, a) {
      const cel = a === 'cel', vs = vendo(e);
      const lista = e === 'vazio' ? [] : GENTE.filter((g) => !vs.includes(g)).slice(0, e === 'um' ? 1 : e === 'eu' ? 4 : 2);
      const palco = e === 'vazio' ? '<div class="bloco vazio"><i class="figs"></i><h1>Ninguém no ar</h1><p>Deixe aberto: o vídeo aparece sozinho.</p></div>' : vs.map((g, i) => `<figure class="bloco player">${jogo(g)}<div class="faixa">${letra(g === EU ? 'R' : g.n)}<strong>${g === EU ? 'Sua tela' : g.n}</strong>${g === EU ? '' : `<div class="ctl">${bt(i ? 'mudo' : 'som', 'Som', i ? '' : 'on')}${bt('cheia', 'Tela cheia')}</div>`}</div>${g === EU ? pilulas() : ''}</figure>`).join('');
      return `<div class="palco n${vs.length}">${palco}</div><aside><div class="bloco cab">${marca()}${bt('link', 'Copiar link')}</div>${lista.map((g) => `<button class="bloco mini">${jogo(g)}<span>${g.n}</span></button>`).join('')}${!cel && e !== 'eu' ? `<button class="bloco cta">${ic('tela')}<span>Transmitir<br>minha tela</span></button>` : ''}${cel && e === 'vazio' ? `<button class="bloco cta">${ic('link')}<span>Chamar os amigos</span></button>` : ''}</aside>`;
    },
  },
];
