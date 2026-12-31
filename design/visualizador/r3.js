// Rodada 3: Sala, assistindo. Três organizações dentro da identidade B.
{
  const NOMES = { w: 'W'.repeat(20), jo: 'Jô', emoji: '🎮🔥 Téo 🌽', kaio: 'Kaio' };
  const SITUACOES = { um: [1, 1], dois: [2, 2], quatro: [4, 4], escolher: [4, 1], parada: [2, 1], falha: [2, 1], mudo: [2, 1], queda: [2, 1] };
  const MAIS = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const mexido = {}; // o que a pessoa clicou, por variação e situação
  const sala = (v, e, n) => {
    const [noAr, vendo] = SITUACOES[e];
    const gente = GENTE.slice(0, noAr).map((g, i) => ({ ...g, i, n: i === 0 && NOMES[n] ? NOMES[n] : g.n }));
    const s = (mexido[v + e] ??= { vendo: gente.slice(0, vendo).map((g) => g.i), som: e === 'mudo' ? null : 0, juntos: e === 'dois' || e === 'quatro' });
    return { e, s, gente, vendo: s.vendo.map((i) => gente[i]), fora: gente.filter((g) => !s.vendo.includes(g.i)) };
  };
  const b = (a, i, icone, rotulo, cls = '', texto = '') => `<button type="button" class="bt ${cls}" data-a="${a}" data-i="${i}" ${texto ? '' : `aria-label="${rotulo}" title="${rotulo}"`}>${icone}${texto}</button>`;
  const somBt = (x, g) => b('som', g.i, ic(x.s.som === g.i ? 'som' : 'mudo'), x.s.som === g.i ? 'Tirar o som' : 'Ouvir este');
  const cheiaBt = (g) => b('cheia', g.i, ic('cheia'), 'Tela cheia');
  const nome = (g, tag = 'strong') => `<${tag} class="nome" title="${g.n}">${g.n}</${tag}>`;
  const video = (x, g, dentro = '', cls = '') => {
    const ruim = g.i === 0 && (x.e === 'parada' || x.e === 'falha') ? x.e : '';
    const msg = ruim === 'parada' ? '<div class="msg"><b>A imagem parou</b><span>O jogo pode estar minimizado.</span></div>'
      : ruim === 'falha' ? '<div class="msg"><b>Não consegui conectar</b><span>A rede de um de vocês bloqueia a conexão direta.</span><button type="button" class="bt forte" data-a="denovo">Tentar de novo</button></div>' : '';
    return `<figure class="video ${ruim} ${cls}" data-i="${g.i}">${jogo(g)}${msg}${dentro}</figure>`;
  };
  const topo = (a) => `<div class="topo some">${marca()}<div class="dir">${bt('link', 'Copiar link')}${a === 'pc' ? bt('tela', '', 'forte', 'Transmitir') : ''}</div></div>`;
  const avisos = (x) => `${x.e === 'queda' ? '<div class="faixa-aviso" role="alert">Sem conexão. Tentando voltar…</div>' : ''}${x.e === 'mudo' && x.s.som === null ? `<div class="ligar">${b('ligar', 0, ic('som'), '', 'forte', 'Ativar o som')}</div>` : ''}`;
  const mini = (x, g) => `<div class="mini"><button type="button" class="ver" data-a="ver" data-i="${g.i}" aria-label="Ver ${g.n}">${jogo(g)}<span title="${g.n}">${g.n}</span></button>${b('junto', g.i, MAIS, `Ver ${g.n} junto`, 'junto')}</div>`;

  window.R3 = {
    id: 'r3', nome: 'Sala: assistir',
    grupos: {
      e: ['Situação', [['um', 'Um no ar'], ['dois', 'Dois lado a lado'], ['quatro', 'Quatro'], ['escolher', '4 no ar, vendo 1'], ['parada', 'Imagem parada'], ['falha', 'Não conectou'], ['mudo', 'Som bloqueado'], ['queda', 'Sem internet']]],
      n: ['Apelido', [['vazio', 'Padrão'], ['w', '20 letras W'], ['jo', '2 letras'], ['emoji', 'Emoji'], ['kaio', 'Kaio']]],
    },
    variacoes: [
      {
        id: 'A', cls: 'S S1', nome: 'Tela inteira (escolhida)', premissa: 'O jogo ocupa tudo. O nome é o título do filme e os outros no ar ficam em miniaturas no canto: um toque troca, o + põe lado a lado. Com o mouse parado, some tudo. É a mais próxima do que você escolheu na primeira rodada.',
        cores: [['Sala apagada', '#0d0506'], ['Poltrona', '#2a0d11'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']],
        tela(e, a, n) {
          const x = sala('A', e, n), um = x.vendo.length === 1;
          const ctl = (g) => `<div class="ctl">${somBt(x, g)}${cheiaBt(g)}${um ? '' : b('tirar', g.i, ic('x'), 'Fechar este')}</div>`;
          return `<div class="palco n${x.vendo.length}">${x.vendo.map((g) => video(x, g, um ? '' : `<figcaption class="some">${nome(g)}${ctl(g)}</figcaption>`)).join('')}</div>${topo(a)}<div class="rodape some">${um ? `<div class="titulo">${ctl(x.vendo[0])}${nome(x.vendo[0], 'h2')}</div>` : '<div class="titulo"></div>'}<div class="minis">${x.fora.map((g) => mini(x, g)).join('')}</div></div>${avisos(x)}`;
        },
      },
      {
        id: 'B', cls: 'S S2', nome: 'Em cartaz', premissa: 'Nada por cima do jogo, nunca. Em cima e embaixo ficam duas faixas pretas, como no cinema, e quem está no ar aparece na de baixo como um cartaz de nomes grandes. Clicar no nome troca, o + põe lado a lado. No celular vira uma programação logo abaixo do vídeo.',
        cores: [['Faixa', '#0d0506'], ['Poltrona', '#2a0d11'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']],
        tela(e, a, n) {
          const x = sala('B', e, n), um = x.vendo.length === 1;
          const item = (g) => {
            const on = x.s.vendo.includes(g.i);
            return `<div class="item ${on ? 'on' : ''}"><button type="button" class="ver" data-a="ver" data-i="${g.i}">${nome(g)}<small>${on ? 'na tela' : `há ${g.t}`}</small></button>${on ? somBt(x, g) + cheiaBt(g) : b('junto', g.i, MAIS, `Ver ${g.n} junto`)}</div>`;
          };
          return `${topo(a)}<div class="palco n${x.vendo.length}">${x.vendo.map((g) => video(x, g, um ? '' : `<figcaption>${nome(g)}<div class="ctl">${somBt(x, g)}${cheiaBt(g)}${b('tirar', g.i, ic('x'), 'Fechar este')}</div></figcaption>`)).join('')}</div>${um || x.fora.length ? `<div class="cartaz n${(um ? x.gente : x.fora).length}">${(um ? x.gente : x.fora).map(item).join('')}</div>` : '<div></div>'}${avisos(x)}`;
        },
      },
      {
        id: 'C', cls: 'S S3', nome: 'Palco e coxia', premissa: 'Todo mundo que está no ar aparece ao mesmo tempo: um grande no palco e os outros passando ao vivo numa coluna ao lado. Clicar num pequeno troca de lugar, e o som vai junto. Um botão deixa todos do mesmo tamanho. Não há o que escolher para começar a ver.',
        cores: [['Sala apagada', '#0d0506'], ['Coxia', '#2a0d11'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']],
        tela(e, a, n) {
          const x = sala('C', e, n), juntos = x.s.juntos && x.gente.length > 1;
          const foco = x.gente[x.s.vendo[0]], lado = x.gente.filter((g) => g !== foco);
          const troca = x.gente.length > 1 ? b('juntos', 0, '', '', 'alterna', juntos ? 'Um grande' : 'Lado a lado') : '';
          const centro = juntos
            ? `<div class="palco n${x.gente.length}">${x.gente.map((g) => video(x, g, `<figcaption class="some">${nome(g)}<div class="ctl">${somBt(x, g)}${cheiaBt(g)}</div></figcaption>`)).join('')}</div><div class="alto some">${troca}</div>`
            : `<div class="palco n1">${video(x, foco, `<figcaption class="some">${nome(foco, 'h2')}<div class="ctl">${somBt(x, foco)}${cheiaBt(foco)}${troca}</div></figcaption>`)}</div>${lado.length ? `<div class="coxia">${lado.map((g) => `<button type="button" class="ver" data-a="ver" data-i="${g.i}">${video(x, g)}<span title="${g.n}">${g.n}</span></button>`).join('')}</div>` : ''}`;
          return `${centro}${topo(a)}${avisos(x)}`;
        },
      },
    ],
    clique(ev) {
      const alvo = ev.target.closest('.S [data-a]');
      if (!alvo) return false;
      const tela = alvo.closest('.S'), v = { S1: 'A', S2: 'B', S3: 'C' }[tela.classList[2]], e = tela.dataset.e, s = mexido[v + e], i = +alvo.dataset.i, a = alvo.dataset.a;
      if (a === 'ver') { s.vendo = [i]; s.som = i; }
      if (a === 'junto') s.vendo = [...s.vendo, i].sort();
      if (a === 'tirar') { s.vendo = s.vendo.filter((k) => k !== i); if (s.som === i) s.som = s.vendo[0]; }
      if (a === 'som') s.som = s.som === i ? null : i;
      if (a === 'ligar') s.som = s.vendo[0];
      if (a === 'juntos') s.juntos = !s.juntos;
      return true;
    },
    // Trocar de situação ou de apelido volta ao começo.
    zera() { for (const k of Object.keys(mexido)) delete mexido[k]; },
    ajusta(estado) {
      document.querySelectorAll('.S').forEach((t) => { t.dataset.e = estado; });
      document.querySelectorAll('.S h2.nome, .S2 .item strong').forEach((n) => {
        n.style.fontSize = '';
        const min = n.tagName === 'H2' ? 28 : 18;
        for (let px = parseFloat(getComputedStyle(n).fontSize); px > min && n.scrollWidth > n.clientWidth; px -= 2) n.style.fontSize = `${px - 2}px`;
      });
    },
  };
}
