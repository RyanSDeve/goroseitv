// Sonda descartável: prova que o vídeo passa pelo SFU. Não é o app.
import { DurableObject } from 'cloudflare:workers';

const SFU = 'https://rtc.live.cloudflare.com/v1/apps';
const ROTAS = [
  ['POST', /^sessions\/new$/],
  ['POST', /^sessions\/[\w-]+\/tracks\/new$/],
  ['PUT', /^sessions\/[\w-]+\/renegotiate$/],
];

const igual = async (a, b) => {
  const h = (v) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
  const [x, y] = await Promise.all([h(a), h(b)]);
  return crypto.subtle.timingSafeEqual(x, y);
};

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (!env.SONDA_KEY || !(await igual(req.headers.get('x-chave') ?? '', env.SONDA_KEY))) {
      return Response.json({ erro: 'chave inválida' }, { status: 401 });
    }

    if (pathname.startsWith('/api/sfu/')) {
      const caminho = pathname.slice('/api/sfu/'.length);
      if (!ROTAS.some(([m, r]) => m === req.method && r.test(caminho))) return new Response(null, { status: 404 });
      const corpo = await req.text();
      const r = await fetch(`${SFU}/${env.REALTIME_APP_ID}/${caminho}`, {
        method: req.method,
        headers: { authorization: `Bearer ${env.REALTIME_APP_SECRET}`, 'content-type': 'application/json' },
        body: corpo || undefined,
      });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json' } });
    }

    const sala = env.SONDA.get(env.SONDA.idFromName('unica'));
    if (pathname === '/api/estado' && req.method === 'GET') return Response.json(await sala.ler());
    if (pathname === '/api/estado' && req.method === 'PUT') return Response.json(await sala.gravar(await req.json()));
    if (pathname === '/api/log' && req.method === 'POST') return Response.json(await sala.anotar(await req.json()));
    if (pathname === '/api/log' && req.method === 'GET') return Response.json(await sala.linhas());
    return new Response(null, { status: 404 });
  },
};

export class Sonda extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS log (quando INTEGER, dados TEXT)');
  }
  async ler() {
    return (await this.ctx.storage.get('estado')) ?? null;
  }
  async gravar(estado) {
    await this.ctx.storage.put('estado', estado);
    return { ok: true };
  }
  anotar(dados) {
    this.sql.exec('INSERT INTO log VALUES (?, ?)', Date.now(), JSON.stringify(dados));
    return { ok: true };
  }
  linhas() {
    return this.sql.exec('SELECT quando, dados FROM log ORDER BY quando DESC LIMIT 5000').toArray()
      .reverse().map((l) => ({ quando: l.quando, ...JSON.parse(l.dados) }));
  }
}
