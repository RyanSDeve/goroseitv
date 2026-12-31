{
  const $ = (id) => document.getElementById(id);
  let op = { v: 'todas', e: 'um', a: 'pc' };
  try { op = { ...op, ...JSON.parse(localStorage.getItem('gorosei-r1') ?? '{}') }; } catch {}
  const grupos = {
    variacoes: ['v', [['todas', 'Todas'], ...VARIACOES.map((x) => [x.id, `${x.id} · ${x.nome}`])]],
    estados: ['e', [['um', 'Um no ar'], ['dois', 'Dois lado a lado'], ['vazio', 'Ninguém no ar'], ['eu', 'Você no ar']]],
    aparelhos: ['a', [['pc', 'PC'], ['cel', 'Celular']]],
  };
  const escala = () => document.querySelectorAll('.m-quadro').forEach((q) => { const t = q.firstElementChild; const k = q.clientWidth / t.offsetWidth; t.style.transform = `scale(${k})`; q.style.height = `${t.offsetHeight * k}px`; });
  const pinta = () => {
    if (op.a === 'cel' && op.e === 'eu') op.e = 'um';
    for (const [id, [k, ops]] of Object.entries(grupos)) $(id).innerHTML = ops.filter(([x]) => !(k === 'e' && x === 'eu' && op.a === 'cel')).map(([x, t]) => `<button data-k="${k}" data-x="${x}" aria-pressed="${op[k] === x}">${t}</button>`).join('');
    const [l, h] = op.a === 'pc' ? [1280, 760] : [390, 800];
    $('mesa').className = `${op.v === 'todas' ? 'todas' : ''} ${op.a}`;
    $('mesa').innerHTML = VARIACOES.filter((x) => op.v === 'todas' || op.v === x.id).map((x) => `<section class="m-carta"><h2>${x.id} · ${x.nome}</h2><p>${x.premissa}</p><div class="m-cores">${x.cores.map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div><div class="m-quadro"><div class="m-tela ${x.id} ${op.a}" style="width:${l}px;height:${h}px">${x.tela(op.e, op.a)}</div></div></section>`).join('');
    escala();
    try { localStorage.setItem('gorosei-r1', JSON.stringify(op)); } catch {}
  };
  document.querySelector('.m-topo').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) { op[b.dataset.k] = b.dataset.x; pinta(); } });
  // Na B, os controles somem com o mouse parado sobre a tela.
  let quieto;
  $('mesa').addEventListener('pointermove', (ev) => { const t = ev.target.closest('.B'); clearTimeout(quieto); document.querySelectorAll('.quieto').forEach((x) => x.classList.remove('quieto')); if (t?.querySelector('.filme')) quieto = setTimeout(() => t.classList.add('quieto'), 2500); });
  addEventListener('resize', escala);
  pinta();
}
