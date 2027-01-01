// Você no ar (só PC). Três organizações dos controles de quem transmite.
{
  const mexido = {};
  const EU_ = () => ({ n: 'Sua tela', c: 'fazenda' });
  const AVISOS = {
    semsom: 'Você está sem som. Quem assiste vê o aviso.',
    minimizado: 'O jogo parece minimizado: a imagem parou para quem assiste.',
    fraco: 'Sua internet está fraca. A imagem baixou sozinha e volta quando melhorar.',
  };
  const estado = (v, e) => (mexido[v + e] ??= { grande: e === 'grande' || e === 'so', aberto: e === 'quem' && v !== 'A' ? 'quem' : e === 'qualidade' ? 'qualidade' : null, som: e !== 'semsom', res: '1080p', fps: '60', parou: false });
  const b = (a, x, html, cls = '', extra = '') => `<button type="button" class="bt ${cls}" data-a="${a}" data-x="${x}" ${extra}>${html}</button>`;
  const vendo = (e) => (e === 'so' ? [] : GENTE.slice(0, 2));
  const seg = (s, chave, ops) => `<div class="seg" role="group">${ops.map((o) => b(chave, o, o === 'Original' || chave === 'res' ? o : `${o} fps`, '', `aria-pressed="${s[chave] === o}"`)).join('')}</div>`;
  const quem = (e) => (vendo(e).length ? `<b>Assistindo você</b>${vendo(e).map((g) => `<span class="pessoa" title="${g.n}">${g.n}</span>`).join('')}` : '<b>Ninguém assistindo</b><span class="mut">Nada é enviado enquanto for assim.</span>');
  const qualidade = (s) => `<b>Resolução</b>${seg(s, 'res', ['720p', '1080p', 'Original'])}<b>Quadros</b>${seg(s, 'fps', ['30', '60'])}`;
  const balao = (s, chave, icone, texto) => b('abre', chave, `${ic(icone)}<span>${texto}</span>`, s.aberto === chave ? 'aberto' : '', `aria-expanded="${s.aberto === chave}"`);
  const somB = (s) => b('som', '', `${ic(s.som ? 'som' : 'mudo')}<span>${s.som ? 'Sem o Discord' : 'Sem som'}</span>`, '', `aria-pressed="${s.som}"`);
  // Na A (escolhida), cada caixinha fica em cima do seu botão; a de quem assiste abre só com o mouse em cima.
  const ancorados = (s, e) => `<div class="ancora ${e === 'quem' ? 'forca' : ''}"><button type="button" class="bt" aria-describedby="quem-assiste">${ic('gente')}<span>${vendo(e).length} assistindo</span></button><div class="pop" id="quem-assiste" role="tooltip">${quem(e)}</div></div>${somB(s)}<div class="ancora">${balao(s, 'qualidade', 'fps', `${s.res} ${s.fps}`)}${s.aberto === 'qualidade' ? `<div class="pop">${qualidade(s)}</div>` : ''}</div>${b('parar', '', `${ic('parar')}<span>Parar</span>`, 'forte')}`;
  const baloes = (s, e) => `${balao(s, 'quem', 'gente', `${vendo(e).length} assistindo`)}${somB(s)}${balao(s, 'qualidade', 'fps', `${s.res} ${s.fps}`)}${b('parar', '', `${ic('parar')}<span>Parar</span>`, 'forte')}`;
  const caixinha = (s, e) => (s.aberto ? `<div class="pop">${s.aberto === 'quem' ? quem(e) : qualidade(s)}</div>` : '');
  const aviso = (s, e) => { const t = e === 'semsom' && s.som ? null : AVISOS[e] ?? (s.som ? null : AVISOS.semsom); return t ? `<div class="alerta" role="status">${t}</div>` : ''; };
  const mini = (g, a, x = '') => `<div class="mini"><button type="button" class="ver" data-a="${a}" data-x="${x}" aria-label="${g.n}">${jogo(g)}<span title="${g.n}">${g.n}</span></button></div>`;
  const palco = (s, e) => `<div class="palco n1"><figure class="video ${e === 'minimizado' && s.grande ? 'parada' : ''}">${jogo(s.grande ? EU_() : GENTE[0])}</figure></div>`;
  const miniaturas = (s, e, semMinha) => {
    const lista = s.grande ? vendo(e).map((g) => mini(g, 'menor')) : [...(semMinha ? [] : [mini(EU_(), 'maior')]), ...vendo(e).slice(1).map((g) => mini(g, 'menor'))];
    return `<div class="minis">${lista.join('')}</div>`;
  };
  const topo = () => `<div class="topo some">${marca()}<div class="dir"><span class="noar"><i></i>Você está no ar</span>${bt('link', 'Copiar link')}</div></div>`;
  const titulo = (s) => `<h2 class="nome" title="${s.grande ? 'Sua tela' : GENTE[0].n}">${s.grande ? 'Sua tela' : GENTE[0].n}</h2>`;
  const parado = (e) => `${topo()}<div class="fim"><h1>Você saiu do ar</h1>${b('volta', '', 'Transmitir de novo', 'forte')}</div>`;
  const cores = [['Sala apagada', '#0d0506'], ['Poltrona', '#2a0d11'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']];
  const variacao = (id, nome, premissa, monta) => ({ id, cls: `S V V${'ABC'.indexOf(id) + 1}`, nome, premissa, cores, tela(e) { const s = estado(id, e); return s.parou ? parado(e) : monta(s, e); } });

  window.R11 = {
    id: 'r11', nome: 'Você no ar', soPc: true,
    grupos: { e: ['Situação', [['pequena', 'Vendo um amigo'], ['grande', 'Minha tela grande'], ['so', 'Só eu'], ['quem', 'Mouse em quem assiste'], ['qualidade', 'Qualidade'], ['semsom', 'Sem som'], ['minimizado', 'Jogo minimizado'], ['fraco', 'Internet fraca']]] },
    variacoes: [
      variacao('A', 'Balões', 'Como você descreveu: quatro balões soltos embaixo, no meio. A lista de quem assiste aparece em cima do botão quando o mouse passa; a qualidade abre no clique, em cima do dela. A sua tela fica em miniatura no canto, e um clique a deixa grande.', (s, e) => `${palco(s, e)}${topo()}<div class="rodape some">${titulo(s)}${miniaturas(s, e)}</div>${aviso(s, e)}<div class="baloes ${s.aberto === 'qualidade' || e === 'quem' ? '' : 'some'}"><div class="fileira">${ancorados(s, e)}</div></div>`),
      variacao('B', 'Controle único', 'Uma barra só, embaixo, com tudo à mostra: quem assiste pelo nome, som, resolução, quadros e Parar. Não abre nada: é um clique para qualquer troca.', (s, e) => `${palco(s, e)}${topo()}<div class="rodape some">${titulo(s)}${miniaturas(s, e)}</div>${aviso(s, e)}<div class="barra some"><div class="quem">${quem(e)}</div>${somB(s)}${seg(s, 'res', ['720p', '1080p', 'Original'])}${seg(s, 'fps', ['30', '60'])}${b('parar', '', `${ic('parar')}<span>Parar</span>`, 'forte')}</div>`),
      variacao('C', 'Cartão no canto', 'Tudo que é seu fica num cartão no canto de baixo: a sua tela e, embaixo dela, os balões. O resto da sala continua igual a quando você só assiste.', (s, e) => `${palco(s, e)}${topo()}<div class="rodape some">${titulo(s)}${s.grande ? miniaturas(s, e) : miniaturas(s, e, true)}</div><div class="cartao ${s.aberto ? '' : 'some'}">${caixinha(s, e)}${aviso(s, e)}${s.grande ? '' : mini(EU_(), 'maior')}<div class="grade">${baloes(s, e)}</div></div>`),
    ],
    clique(ev) {
      const alvo = ev.target.closest('.V [data-a]');
      if (!alvo) return false;
      const tela = alvo.closest('.V'), id = 'ABC'[+tela.classList[3].slice(1) - 1], s = mexido[id + tela.dataset.e], { a, x } = alvo.dataset;
      if (a === 'abre') s.aberto = s.aberto === x ? null : x;
      if (a === 'som') s.som = !s.som;
      if (a === 'res' || a === 'fps') s[a] = x;
      if (a === 'maior') s.grande = true;
      if (a === 'menor') s.grande = false;
      if (a === 'parar') s.parou = true;
      if (a === 'volta') s.parou = false;
      return true;
    },
    zera() { for (const k of Object.keys(mexido)) delete mexido[k]; },
    ajusta(e) {
      document.querySelectorAll('.V').forEach((t) => { t.dataset.e = e; });
      document.querySelectorAll('.V h2.nome').forEach((n) => { n.style.fontSize = ''; for (let px = parseFloat(getComputedStyle(n).fontSize); px > 28 && n.scrollWidth > n.clientWidth; px -= 2) n.style.fontSize = `${px - 2}px`; });
    },
  };
}
