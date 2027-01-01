import '@fontsource-variable/lexend/wght.css';
import './estilos/base.css';
import './estilos/entrada.css';
import './estilos/sala.css';
import './estilos/vazia.css';
import './estilos/avisos.css';
import './estilos/antes.css';
import './estilos/noar.css';
import './estilos/apelido.css';

import { FECHAMENTO } from '../regras/protocolo';
import { guardarApelido, lerApelido } from './apelido-salvo';
import { conectar } from './rede/conectar';
import { entrada } from './telas/entrada';
import { telaDaSala } from './telas/sala';

const raiz = document.getElementById('palco') as HTMLElement;

const SEM_CONEXAO = 'Sem conexão. Tentando voltar…';
const QUEBROU = 'Algo deu errado. Recarregue a página.';

function entrarNaSala(apelido: string): void {
  const tela = telaDaSala(raiz, {
    apelido,
    aoTrocar: (novo) => {
      guardarApelido(novo);
      ligacao.trocarApelido(novo);
    },
  });
  const ligacao = conectar({
    apelido,
    aoMensagem: (mensagem) => {
      if (mensagem.tipo === 'cheia') tela.mostrar('cheia');
      else if (mensagem.tipo === 'sala') tela.mostrar('vazia'); // os vídeos chegam no bloco 7
    },
    aoEstado: (estado, codigo) => {
      if (estado === 'ligada') tela.aviso(null);
      else if (estado === 'caiu') tela.cair(SEM_CONEXAO);
      else if (codigo === FECHAMENTO.semLugar) tela.mostrar('sem-fila');
      else tela.cair(QUEBROU);
    },
  });
}

async function comecar(): Promise<void> {
  if (import.meta.env.MODE === 'demo') {
    const { abrirApoio } = await import('./demo/apoio');
    if (abrirApoio(raiz, location.search)) return;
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
