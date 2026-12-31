// Sonda descartável: prova o vídeo ponto a ponto. Aqui só passam os sinais, nunca o vídeo. Não é o app.
import { DurableObject } from 'cloudflare:workers';

async function confere(chave, env) {
  if (!env.SONDA_KEY || typeof chave !== 'string') return false;
  const h = (v) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
  const [a, b] = await Promise.all([h(chave), h(env.SONDA_KEY)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    const sala = env.SONDA.get(env.SONDA.idFromName('unica'));
    // O navegador não manda cabeçalho no WebSocket: a chave vai na primeira mensagem.
    if (pathname === '/api/ws' && req.headers.get('upgrade') === 'websocket') return sala.fetch(req);
    if (!(await confere(req.headers.get('x-chave'), env))) return Response.json({ erro: 'chave inválida' }, { status: 401 });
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

  fetch() {
    const [cliente, servidor] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(servidor);
    return new Response(null, { status: 101, webSocket: cliente });
  }

  gente() {
    return this.ctx.getWebSockets().map((ws) => ({ ws, eu: ws.deserializeAttachment() })).filter((g) => g.eu);
  }

  async webSocketMessage(ws, texto) {
    let m;
    try { m = JSON.parse(texto); } catch { return ws.close(1008, 'mensagem inválida'); }
    const eu = ws.deserializeAttachment();
    if (!eu) {
      if (m.tipo !== 'entrar' || !(await confere(m.chave, this.env))) return ws.close(1008, 'chave inválida');
      const novo = { id: crypto.randomUUID().slice(0, 8), papel: m.papel === 'transmite' ? 'transmite' : 'assiste' };
      const outros = this.gente();
      if (novo.papel === 'transmite' && outros.some((g) => g.eu.papel === 'transmite')) return ws.close(1008, 'já tem alguém transmitindo');
      ws.serializeAttachment(novo);
      ws.send(JSON.stringify({ tipo: 'entrou', id: novo.id }));
      for (const g of outros) {
        if (novo.papel === 'transmite') ws.send(JSON.stringify({ tipo: 'novo', de: g.eu.id }));
        else if (g.eu.papel === 'transmite') g.ws.send(JSON.stringify({ tipo: 'novo', de: novo.id }));
      }
      return;
    }
    if (m.tipo !== 'sinal') return;
    // Quem assiste não sabe quem transmite: sem destino, vai para o transmissor.
    const alvo = this.gente().find((g) => (m.para ? g.eu.id === m.para : g.eu.papel === 'transmite'));
    alvo?.ws.send(JSON.stringify({ tipo: 'sinal', de: eu.id, dados: m.dados }));
  }

  webSocketClose(ws) {
    const eu = ws.deserializeAttachment();
    if (!eu) return;
    for (const g of this.gente()) if (g.ws !== ws && g.eu.papel !== eu.papel) g.ws.send(JSON.stringify({ tipo: 'saiu', de: eu.id }));
  }

  webSocketError(ws) { this.webSocketClose(ws); }

  anotar(dados) {
    this.sql.exec('INSERT INTO log VALUES (?, ?)', Date.now(), JSON.stringify(dados));
    return { ok: true };
  }

  linhas() {
    return this.sql.exec('SELECT quando, dados FROM log ORDER BY quando DESC LIMIT 5000').toArray()
      .reverse().map((l) => ({ quando: l.quando, ...JSON.parse(l.dados) }));
  }
}
