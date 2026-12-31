{
  const $ = (id) => document.getElementById(id);
  const RODADAS = [
    window.R6,
    window.R7,
    window.R8,
    window.R5,
    window.R4,
    window.R3,
    window.R2,
    {
      id: 'r1', nome: 'Identidade (B escolhida)', variacoes: VARIACOES,
      grupos: { e: ['Situação', [['um', 'Um no ar'], ['dois', 'Dois lado a lado'], ['vazio', 'Ninguém no ar'], ['eu', 'Você no ar']]] },
    },
  ];
  const inicio = { r: 'r6', v: 'todas', a: 'pc', r1: { e: 'um' }, r3: { e: 'um', n: 'vazio' }, r4: { e: 'sozinho' }, r5: { e: 'cheia' }, r6: { e: 'so' }, r7: { e: 'so' }, r8: { e: 'so' }, r2: { e: 'prim', n: 'vazio' } };
  let op = inicio;
  try { op = { ...inicio, ...JSON.parse(localStorage.getItem('gorosei-r6') ?? '{}') }; } catch {}
  // Endereço com #r=r2&v=A&a=cel&e=errada&n=w abre direto numa combinação.
  const h = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  for (const [k, x] of Object.entries(h)) { if (['r', 'v', 'a'].includes(k)) op[k] = x; else op[op.r][k] = x; }
  const escala = () => document.querySelectorAll('.m-quadro').forEach((q) => { const t = q.firstElementChild; const k = q.clientWidth / t.offsetWidth; t.style.transform = `scale(${k})`; q.style.height = `${t.offsetHeight * k}px`; });
  // Nome diminui até caber; no mínimo, corta com reticências. Nunca empurra nem cobre o resto.
  const ajustaNomes = () => document.querySelectorAll('.B .filme figcaption').forEach((n) => {
    const t = n.closest('.m-tela'), k = t.getBoundingClientRect().width / t.offsetWidth, r = n.getBoundingClientRect();
    const f = n.parentElement.getBoundingClientRect(), p = t.querySelector('.proximos')?.getBoundingClientRect();
    const colide = p && p.width && p.top < r.bottom && p.bottom > r.top;
    n.style.maxWidth = `${((colide ? p.left - 24 * k : f.right - 24 * k) - r.left) / k}px`;
    n.title = n.textContent;
    for (let px = parseFloat(getComputedStyle(n).fontSize); px > 28 && n.scrollWidth > n.clientWidth; px -= 2) n.style.fontSize = `${px - 2}px`;
  });
  const botoes = (k, lista, atual) => lista.map(([x, t]) => `<button data-k="${k}" data-x="${x}" aria-pressed="${atual === x}">${t}</button>`).join('');
  const pinta = () => {
    const R = RODADAS.find((x) => x.id === op.r) ?? RODADAS[0], s = op[R.id];
    if (R.id === 'r1' && op.a === 'cel' && s.e === 'eu') s.e = 'um';
    $('rodadas').innerHTML = botoes('r', RODADAS.map((x) => [x.id, `R${x.id.slice(1)} · ${x.nome}`]), R.id);
    $('variacoes').innerHTML = botoes('v', [['todas', 'Todas'], ...R.variacoes.map((x) => [x.id, `${x.id} · ${x.nome}`])], op.v);
    $('aparelhos').innerHTML = botoes('a', [['pc', 'PC'], ['cel', 'Celular']], op.a);
    $('filtros').innerHTML = Object.entries(R.grupos).filter(([, [, l]]) => l.length > 1).map(([k, [rot, lista]]) => `<div class="m-grupo" role="group" aria-label="${rot}">${botoes(k, lista.filter(([x]) => !(x === 'eu' && op.a === 'cel')), s[k])}</div>`).join('');
    const [l, a] = op.a === 'pc' ? [1280, 760] : [390, 800];
    $('mesa').className = `${op.v === 'todas' ? 'todas' : ''} ${op.a}`;
    $('mesa').innerHTML = R.variacoes.filter((x) => op.v === 'todas' || op.v === x.id).map((x) => `<section class="m-carta"><h2>${x.id} · ${x.nome}</h2><p>${x.premissa}</p><div class="m-cores">${x.cores.map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div><div class="m-quadro"><div class="m-tela ${x.cls ?? x.id} ${op.a}" style="width:${l}px;height:${a}px">${x.tela(s.e, op.a, s.n)}</div></div></section>`).join('');
    escala();
    ajustaNomes();
    R.ajusta?.(s.e);
    try { localStorage.setItem('gorosei-r6', JSON.stringify(op)); } catch {}
    acorda();
  };
  document.querySelector('.m-topo').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; const { k, x } = b.dataset; if (['e', 'n'].includes(k)) window.R3.zera(); if (['r', 'v', 'a'].includes(k)) op[k] = x; else op[op.r][k] = x; if (k === 'r') op.v = 'todas'; pinta(); });
  // Nada é enviado de verdade: os formulários só mostram o desenho.
  $('mesa').addEventListener('submit', (ev) => ev.preventDefault());
  $('mesa').addEventListener('input', () => window.R2.ajusta());
  $('mesa').addEventListener('click', (ev) => { if (window.R3.clique(ev)) pinta(); });
  // Na sala, os controles somem depois de 2,5 s sem mexer, contados desde que a tela abre.
  let quieto;
  function acorda() {
    clearTimeout(quieto);
    document.querySelectorAll('.quieto').forEach((x) => x.classList.remove('quieto'));
    quieto = setTimeout(() => document.querySelectorAll('.B, .S').forEach((t) => { if (t.querySelector('.filme, .video')) t.classList.add('quieto'); }), 2500);
  }
  for (const x of ['pointermove', 'pointerdown', 'keydown']) addEventListener(x, acorda);
  addEventListener('resize', escala);
  pinta();
  document.fonts?.ready.then(pinta);
}
