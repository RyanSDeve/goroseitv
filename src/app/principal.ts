import '@fontsource-variable/lexend/wght.css';
import './estilos/base.css';
import './estilos/entrada.css';
import './estilos/sala.css';
import './estilos/vazia.css';
import './estilos/avisos.css';
import './estilos/antes.css';
import './estilos/noar.css';
import './estilos/apelido.css';

import { guardarApelido, lerApelido } from './apelido-salvo';
import { conectar } from './rede/conectar';
import { entrada } from './telas/entrada';
import { MARCA, montar } from './telas/pecas';

const raiz = document.getElementById('palco') as HTMLElement;

function entrarNaSala(apelido: string): void {
  montar(raiz, 'N N2', `<div class="topo">${MARCA}</div>`); // enquanto a sala não responde
  conectar({ apelido, aoMensagem: () => {}, aoEstado: () => {} });
}

async function comecar(): Promise<void> {
  if (import.meta.env.MODE === 'demo') {
    const { abrirCena } = await import('./demo/cenas');
    if (abrirCena(raiz, location.search)) return;
  }
  const salvo = lerApelido();
  if (salvo) return entrarNaSala(salvo);
  entrada(raiz, {
    aoEntrar: (apelido) => {
      guardarApelido(apelido);
      entrarNaSala(apelido);
    },
  });
}

comecar();
