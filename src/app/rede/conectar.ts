// A ligação com o que o navegador tem: o endereço do site, a janela e o relógio do Worker.
import { aparelhoDoNavegador } from './aparelho';
import { ligar, type Opcoes, type Soquete } from './ligacao';

const RECARREGOU = 'goroseitv.recarregou';

type DoSite = Pick<Opcoes, 'apelido' | 'aoMensagem' | 'aoEstado' | 'transmitindo' | 'comSom' | 'aoVoltar'>;

// Uma recarga só: se a versão continuar antiga, fica parada em vez de recarregar para sempre.
function recarregar(): boolean {
  try {
    if (sessionStorage.getItem(RECARREGOU)) return false;
    sessionStorage.setItem(RECARREGOU, '1');
  } catch {
    return false;
  }
  location.reload();
  return true;
}

export function conectar(opcoes: DoSite) {
  const ligacao = ligar({
    ...opcoes,
    // O WebSocket serve de Soquete; só os tipos dos eventos são mais largos.
    abrir: () => new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws`) as unknown as Soquete,
    janela: window,
    aparelho: aparelhoDoNavegador(),
    aoEstado: (estado, codigo) => {
      if (estado === 'ligada') {
        try {
          sessionStorage.removeItem(RECARREGOU);
        } catch {
          // Sem armazenamento, não há recarga para esquecer.
        }
      }
      opcoes.aoEstado(estado, codigo);
    },
    aoVersaoAntiga: () => {
      if (!recarregar()) opcoes.aoEstado('parada');
    },
  });
  const relogio = new Worker(new URL('./relogio.worker.ts', import.meta.url), { type: 'module' });
  relogio.onmessage = () => ligacao.tique();
  return ligacao;
}
