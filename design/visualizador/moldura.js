{
  const $ = (id) => document.getElementById(id);
  const R1 = {
    id: 'r1', variacoes: VARIACOES,
    grupos: { e: ['Situação', [['um', 'Um no ar'], ['dois', 'Dois lado a lado'], ['vazio', 'Ninguém no ar'], ['eu', 'Você no ar']]] },
  };
  // Uma aba por tela, na ordem de uso. `escolhida` é a variação que o dono escolheu naquela rodada.
  const TELAS = [
    ['entrada', 'Entrada e senha', [[window.R2, 'A']]],
    ['sala', 'Sala: assistir', [[window.R3, 'A']]],
    ['vazia', 'Ninguém no ar', [[window.R4, 'B']]],
    ['cheia', 'Sala cheia', [[window.R5, null], [window.R6, 'A']]],
    ['trancada', 'Sala trancada', [[window.R7, 'A']]],
    ['removido', 'Removido', [[window.R8, 'C']]],
    ['antes', 'Antes de transmitir', [[window.R9, 'A']]],
    ['som', 'Ajudante de som', [[window.R10, 'A']]],
    ['noar', 'Você no ar', [[window.R11, 'A']]],
    ['dono-entrar', 'Dono: entrar', [[window.R12, 'A']]],
    ['dono-agora', 'Dono: Agora', [[window.R13, 'A']]],
    ['dono-historico', 'Dono: Histórico', [[window.R14, 'A']]],
    ['dono-seguranca', 'Dono: Segurança', [[window.R15, 'A']]],
    ['navegacao', 'Navegação', [[window.R16, 'A']]],
    ['identidade', 'Identidade', [[R1, 'B']]],
  ].map(([id, nome, rodadas]) => ({ id, nome, rodadas: rodadas.map(([r, escolhida]) => Object.assign(r, { escolhida })) }));
  const rodadaDe = (id) => TELAS.find((t) => t.rodadas.some((r) => r.id === id));
  const inicio = { t: 'entrada', rodada: {}, v: {}, a: 'pc', r1: { e: 'um' }, r2: { e: 'prim', n: 'vazio' }, r3: { e: 'um', n: 'vazio' }, r4: { e: 'sozinho' }, r5: { e: 'cheia' }, r6: { e: 'so' }, r7: { e: 'so' }, r8: { e: 'so' }, r9: { e: 'so' }, r10: { e: 'oferta' }, r11: { e: 'pequena' }, r12: { e: 'entrar' }, r13: { e: 'normal' }, r14: { e: 'cheio' }, r15: { e: 'desligada' }, r16: { e: 'dono', n: 'ryan' } };
  let op = structuredClone(inicio);
  try { op = { ...op, ...JSON.parse(localStorage.getItem('gorosei-telas') ?? '{}') }; } catch {}
  // Endereço com #r=r2&v=A&a=cel&e=errada&n=w abre direto numa combinação.
  const h = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  if (h.r && rodadaDe(h.r)) { op.t = rodadaDe(h.r).id; op.rodada[op.t] = h.r; }
  for (const [k, x] of Object.entries(h)) { if (k === 'a') op.a = x; else if (k === 'v') op.v[h.r] = x; else if (k !== 'r' && op[h.r]) op[h.r][k] = x; }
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
  const linha = (rotulo, k, lista, atual) => `<div class="m-linha" role="group" aria-label="${rotulo}"><span>${rotulo}</span><div class="m-grupo">${botoes(k, lista, atual)}</div></div>`;
  // Tela escolhida: a última rodada. Abre já na variação escolhida.
  const agora = () => {
    const T = TELAS.find((x) => x.id === op.t) ?? TELAS[0];
    const R = T.rodadas.find((r) => r.id === op.rodada[T.id]) ?? T.rodadas.at(-1);
    return { T, R, s: op[R.id], v: op.v[R.id] ?? (R.escolhida || 'todas') };
  };
  const pinta = () => {
    const { T, R, s, v } = agora(), ap = R.soPc ? 'pc' : op.a;
    if (R.id === 'r1' && op.a === 'cel' && s.e === 'eu') s.e = 'um';
    const rodadas = T.rodadas.length > 1 ? linha('Rodada', 'rodada', T.rodadas.map((r, i) => [r.id, `${i + 1}ª${r.escolhida ? '' : ' (descartada)'}`]), R.id) : '';
    const aparelhos = R.soPc ? [['pc', 'PC (celular não transmite)']] : [['pc', 'PC'], ['cel', 'Celular']];
    const filtros = Object.entries(R.grupos).filter(([, [, l]]) => l.length > 1).map(([k, [rot, lista]]) => linha(rot, k, lista.filter(([x]) => !(x === 'eu' && op.a === 'cel')), s[k])).join('');
    const variacoes = R.variacoes.length > 1 ? linha('Variação', 'v', [...R.variacoes.map((x) => [x.id, `${x.id === R.escolhida ? '✓ ' : ''}${x.id} · ${x.nome}`]), ['todas', 'Comparar todas']], v) : '';
    $('topo').innerHTML = linha('Tela', 't', TELAS.map((x) => [x.id, x.nome]), T.id) + rodadas + variacoes + filtros + linha('Aparelho', 'a', aparelhos, ap);
    const [l, a] = ap === 'pc' ? [1280, 760] : [390, 800];
    const selo = (x) => `<em class="m-selo ${x.id === R.escolhida ? 'sim' : ''}">${R.escolhida === '' ? 'Em análise' : x.id === R.escolhida ? 'Escolhida' : 'Descartada'}</em>`;
    $('mesa').className = `${v === 'todas' ? 'todas' : ''} ${ap}`;
    $('mesa').innerHTML = R.variacoes.filter((x) => v === 'todas' || v === x.id).map((x) => `<section class="m-carta"><h2>${x.id} · ${x.nome} ${selo(x)}</h2><p>${x.premissa}</p><div class="m-cores">${x.cores.map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div><div class="m-quadro"><div class="m-tela ${x.cls ?? x.id} ${ap}" style="width:${l}px;height:${a}px">${x.tela(s.e, ap, s.n)}</div></div></section>`).join('');
    escala();
    ajustaNomes();
    R.ajusta?.(s.e);
    try { localStorage.setItem('gorosei-telas', JSON.stringify(op)); } catch {}
    acorda();
  };
  $('topo').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const { k, x } = b.dataset, { T, R } = agora();
    if (['e', 'n'].includes(k)) { window.R3.zera(); window.R11.zera(); window.R16.zera(); }
    if (k === 't' || k === 'a') op[k] = x;
    else if (k === 'rodada') op.rodada[T.id] = x;
    else if (k === 'v') op.v[R.id] = x;
    else op[R.id][k] = x;
    pinta();
    if (k === 't') scrollTo(0, 0);
  });
  // Nada é enviado de verdade: os formulários só mostram o desenho.
  $('mesa').addEventListener('submit', (ev) => ev.preventDefault());
  $('mesa').addEventListener('input', () => window.R2.ajusta());
  $('mesa').addEventListener('click', (ev) => { if (agora().R.clique?.(ev)) pinta(); });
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
