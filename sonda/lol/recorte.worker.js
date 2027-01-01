// Recorte de cada quadro, fora da página (que fica escondida atrás do jogo).

/** Retângulo em números pares, dentro do quadro. null: não há o que recortar. */
export function retanguloPar(r, largura, altura) {
  if (!r) return null;
  const par = (n) => n - (n % 2);
  const x = par(Math.max(0, r.x));
  const y = par(Math.max(0, r.y));
  const width = par(Math.min(r.w, largura - x));
  const height = par(Math.min(r.h, altura - y));
  return width > 0 && height > 0 ? { x, y, width, height } : null;
}

if (typeof WorkerGlobalScope !== 'undefined') {
  let pedido = null;
  let quadros = 0;
  self.onmessage = ({ data }) => {
    if ('retangulo' in data) pedido = data.retangulo;
    else if (data.contar) self.postMessage({ quadros });
    else {
      data.entrada
        .pipeThrough(
          new TransformStream({
            transform(quadro, saida) {
              quadros++;
              const visivel = quadro.visibleRect;
              const r = retanguloPar(pedido, visivel.width, visivel.height);
              if (!r) return saida.enqueue(quadro);
              const visibleRect = { x: visivel.x + r.x, y: visivel.y + r.y, width: r.width, height: r.height };
              saida.enqueue(new VideoFrame(quadro, { visibleRect, displayWidth: r.width, displayHeight: r.height }));
              quadro.close();
            },
          }),
        )
        .pipeTo(data.saida);
    }
  };
}
