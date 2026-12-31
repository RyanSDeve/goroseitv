// Resume o log da sonda, uma linha por transmissão e papel. Uso: npm run resumo -- https://endereço
const base = process.argv[2] ?? 'http://localhost:8787';
const r = await fetch(base + '/api/log', { headers: { 'x-chave': process.env.SONDA_KEY } });
if (!r.ok) throw new Error('log: ' + r.status);
const grupos = Map.groupBy(await r.json(), (l) => l.sessao.slice(0, 6) + ' ' + l.papel);
const num = (ls, c) => ls.map((l) => l[c]).filter((x) => typeof x === 'number').sort((a, b) => a - b);
const pct = (v, p) => (v.length ? v[Math.min(v.length - 1, Math.floor(v.length * p))] : null);
for (const [nome, ls] of grupos) {
  const u = ls.at(-1);
  const resumo = (c) => { const v = num(ls, c); return v.length ? `${pct(v, 0.05)} / ${pct(v, 0.5)} / ${pct(v, 0.95)}` : '-'; };
  const soma = (c) => num(ls, c).reduce((a, b) => a + b, 0);
  const conta = (c) => JSON.stringify(Object.fromEntries([...Map.groupBy(ls, (l) => String(l[c]))].map(([k, v]) => [k, v.length])));
  console.log(`\n== ${nome}: ${((ls.at(-1).quando - ls[0].quando) / 60000).toFixed(1)} min, ${u.codec} ${u.perfil ?? ''}`);
  console.log(`tamanho ${conta('tamanho')} | hardware ${conta('porHardware')} ${u.encoder ?? u.decoder}`);
  console.log(`(pior 5% / mediana / melhor 5%) fps ${resumo('fps')} | Mbps ${resumo('mbpsReal')} | rtt ${resumo('rttMs')}`);
  if (u.papel === 'transmite') console.log(`capturado ${resumo('fpsCapturado')} | codificar ms ${resumo('codificarMs')} | limite ${conta('limite')} | encoder eficiente ${u.encoderEficiente} | no ar ${u.noArMs} ms | ${u.superficie} som=${u.som} (${u.somPedido})`);
  else console.log(`fila ms ${resumo('filaMs')} | processar ms ${resumo('processarMs')} | perdidos ${soma('perdidos')}/${soma('recebidos')} | descartados ${soma('descartados')} | travadas ${soma('travadas')} (${soma('travadoS').toFixed(1)} s) | recebe ${u.recebe}`);
}
