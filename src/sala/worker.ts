import type { Ambiente } from './sala';

export { Sala } from './sala';

export default {
  fetch: (pedido, env) => env.SALA.get(env.SALA.idFromName('unica')).fetch(pedido),
} satisfies ExportedHandler<Ambiente>;
