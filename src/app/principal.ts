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
import { criarConexao } from './video/comum';
import type { Fonte } from './video/fonte';
import { criarVideo } from './video/video';

const raiz = document.getElementById('palco') as HTMLElement;

const SEM_CONEXAO = 'Sem conexão. Tentando voltar…';
const QUEBROU = 'Algo deu errado. Recarregue a página.';

// Só o quadro da página dos quatro (demo) muda estes dois: o apelido não é guardado e a tela é inventada.
interface Jeito {
  guardar?: (apelido: string) => void;
  fonte?: () => Fonte;
}

function entrarNaSala(apelido: string, { guardar = guardarApelido, fonte }: Jeito = {}): void {
  const video = criarVideo({
    enviar: (mensagem) => ligacao.enviar(mensagem),
    criarConexao,
    documento: document,
    aoMudar: () => tela.atualizar(),
  });
  const eu = {
    apelido,
    aoTrocar: (novo: string) => {
      guardar(novo);
      ligacao.trocarApelido(novo);
    },
  };
  let plateia: readonly string[] = []; // quem assiste a esta pessoa
  const tela = telaDaSala(raiz, eu, video, () => plateia, fonte);
  const ligacao = conectar({
    apelido,
    aoMensagem: (mensagem) => {
      if (mensagem.tipo === 'sala') plateia = mensagem.visao.plateia.map((p) => p.apelido);
      video.mensagem(mensagem);
      if (mensagem.tipo === 'cheia') tela.mostrar('cheia');
      else if (mensagem.tipo === 'sala') tela.mostrar('dentro');
    },
    aoEstado: (estado, codigo) => {
      if (estado === 'ligada') tela.aviso(null);
      else if (estado === 'caiu') tela.cair(SEM_CONEXAO);
      else if (codigo === FECHAMENTO.semLugar) {
        video.foraDaSala();
        tela.mostrar('sem-fila');
      }
      else tela.cair(QUEBROU);
    },
    transmitindo: video.transmitindo,
    comSom: video.comSom,
    aoVoltar: video.reanunciar,
  });
}

async function comecar(): Promise<void> {
  if (import.meta.env.MODE === 'demo') {
    const { pessoaDoQuadro } = await import('./demo/quadro');
    const pessoa = pessoaDoQuadro(location.search);
    if (pessoa) return entrarNaSala(pessoa.apelido, { guardar: () => {}, fonte: pessoa.fonte });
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
