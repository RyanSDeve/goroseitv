// O Pages não define Durable Object: aqui só se repassa o pedido à sala única.
export const onRequest: PagesFunction<{ SALA: DurableObjectNamespace }> = ({ request, env }) =>
  env.SALA.get(env.SALA.idFromName('unica')).fetch(request);
