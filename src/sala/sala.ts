import { DurableObject } from 'cloudflare:workers';

const ESQUEMA = 1;

export interface Ambiente {
  SALA: DurableObjectNamespace<Sala>;
  VERSAO: WorkerVersionMetadata;
}

export class Sala extends DurableObject<Ambiente> {
  private readonly sql: SqlStorage;

  constructor(ctx: DurableObjectState, env: Ambiente) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS meta (chave TEXT PRIMARY KEY, valor TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS contagem (nome TEXT PRIMARY KEY, total INTEGER)');
    this.sql.exec("INSERT OR IGNORE INTO meta (chave, valor) VALUES ('esquema', ?)", String(ESQUEMA));
  }

  fetch(pedido: Request): Response {
    const { pathname, origin } = new URL(pedido.url);
    if (pathname === '/api/saude' && pedido.method === 'GET') return this.saude();
    if (pathname !== '/api/ws') return new Response(null, { status: 404 });
    if (pedido.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 });
    if (pedido.headers.get('Origin') !== origin) return new Response(null, { status: 403 });
    return this.abrir();
  }

  private abrir(): Response {
    const [cliente, servidor] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(servidor);
    this.sql.exec(
      "INSERT INTO contagem (nome, total) VALUES ('aberturas', 1) ON CONFLICT (nome) DO UPDATE SET total = total + 1",
    );
    return new Response(null, { status: 101, webSocket: cliente });
  }

  private saude(): Response {
    const meta = this.sql.exec<{ valor: string }>("SELECT valor FROM meta WHERE chave = 'esquema'").one();
    const [contagem] = this.sql
      .exec<{ total: number }>("SELECT total FROM contagem WHERE nome = 'aberturas'")
      .toArray();
    return Response.json({
      ok: true,
      versao: this.env.VERSAO.id,
      esquema: Number(meta.valor),
      aberturas: contagem?.total ?? 0,
    });
  }
}
