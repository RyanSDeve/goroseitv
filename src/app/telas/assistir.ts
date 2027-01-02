// Quem está no ar (R3, variação A, Tela inteira): de um a quatro vídeos e, no canto, os outros em miniatura.
// A tela fica de pé enquanto durar: o <video> de cada pessoa nunca é recriado, senão a imagem pisca.
import type { Qualidade } from '../../regras/qualidade';
import { amplificador } from '../amplificador';
import type { EstadoDaVista } from '../video/espectador';
import { guardarVolume, lerVolume } from '../volume-salvo';
import { botaoDeApelido, type Eu } from './apelido';
import { baloes, internetFraca, MARCA_NO_AR } from './noar';
import { achar, celular, copiarLink, encolher, ic, MARCA, montar } from './pecas';

export interface Transmissao {
  id: string;
  apelido: string;
  som: boolean;
}

export interface Vista {
  id: string;
  estado: EstadoDaVista;
  midia: MediaStream | null;
}

export interface Quadro {
  transmissoes: readonly Transmissao[]; // dos outros, da mais antiga à mais nova
  vistas: readonly Vista[];
  noAr?: NoAr | null;
  ouvido?: string | null; // o único com som (RN-06)
  semOuvir?: boolean; // a própria tela inteira vai ao ar com som: nada se ouve aqui
}

export interface NoAr {
  midia: MediaStream | null;
  plateia: readonly string[]; // os apelidos de quem assiste
  grande: boolean; // a própria tela ocupa tudo
  fraca?: boolean; // a internet não está aguentando
  qualidade?: Qualidade;
}

export interface Acoes {
  ver: (id: string) => void;
  junto: (id: string) => void;
  tirar: (id: string) => void;
  tentarDeNovo: (id: string) => void;
  som?: (id: string) => void; // liga, desliga ou leva o som
  qualidade?: (nova: Qualidade) => void;
  transmitir?: () => void; // sem isto, esta pessoa só assiste
  parar?: () => void;
  maior?: () => void; // a própria tela grande
}

const MAXIMO_DE_VISTAS = 4;
const EU = 'eu'; // a própria tela; os ids da sala são sorteados
const SUA_TELA = 'Sua tela';
const LARGURA_DO_QUADRO = 344; // o dobro da miniatura
const GUARDAR_MS = 2000;
const PARADO_MS = 2500;
// Com um balão aberto, os controles ficam.
const BALAO_ABERTO = '.balao, .baloes [aria-expanded=true], .ancora:hover > [role=tooltip]';
const MEXEU = ['pointermove', 'pointerdown', 'keydown'] as const;

const COPIAR = `<button type="button" class="bt" data-a="copiar" aria-label="Copiar link" title="Copiar link">${ic('link')}</button>`;
const TRANSMITIR = `<button type="button" class="bt forte" data-a="transmitir" title="Transmitir">${ic('tela')}<span>Transmitir</span></button>`;
const SEM_SOM = '<span class="semsom">Sem som</span>';
const LIGAR = `<button type="button" class="bt forte" data-a="ligar">${ic('som')}<span>Ativar o som</span></button>`;
const OUVIR =
  '<button type="button" class="bt" data-a="som"></button><input type="range" class="volume" min="0" max="200" aria-label="Volume">';
const FALHA = `<div class="msg"><b>Não consegui conectar</b><span>A rede de um de vocês bloqueia a conexão direta.</span><button type="button" class="bt forte" data-a="denovo">Tentar de novo</button></div>`;

const acao = (nome: string, icone: Parameters<typeof ic>[0], rotulo: string) =>
  `<button type="button" class="bt" data-a="${nome}" aria-label="${rotulo}" title="${rotulo}">${ic(icone)}</button>`;

// O último quadro que esta pessoa viu de cada transmissão, para a miniatura (RN-04: nada ao vivo ali).
const ultimos = new Map<string, HTMLCanvasElement>();

function guardar(id: string, video: HTMLVideoElement): void {
  if (video.readyState < 2 || !video.videoWidth) return;
  const quadro = ultimos.get(id) ?? document.createElement('canvas');
  quadro.width = LARGURA_DO_QUADRO;
  quadro.height = Math.round((LARGURA_DO_QUADRO * video.videoHeight) / video.videoWidth);
  quadro.getContext('2d')?.drawImage(video, 0, 0, quadro.width, quadro.height);
  ultimos.set(id, quadro);
}

function escrever(elemento: HTMLElement, texto: string): void {
  elemento.textContent = texto;
  elemento.title = texto;
}

// Refaz o pedaço só quando o que ele mostra muda: assim o foco e o ponteiro não se perdem à toa.
function mudou(elemento: HTMLElement, assinatura: string): boolean {
  if (elemento.dataset.assinatura === assinatura) return false;
  elemento.dataset.assinatura = assinatura;
  return true;
}

// Deixa os filhos na ordem pedida, movendo o mínimo.
function ordenar(caixa: Element, filhos: readonly Element[]): void {
  for (const velho of [...caixa.children]) if (!filhos.includes(velho)) velho.remove();
  for (const [i, filho] of filhos.entries()) {
    if (caixa.children[i] !== filho) caixa.insertBefore(filho, caixa.children[i] ?? null);
  }
}

interface Figura {
  figura: HTMLElement;
  video: HTMLVideoElement;
  sobre: HTMLElement; // o que fica por cima da imagem
}

function novaFigura(id: string): Figura {
  const figura = document.createElement('figure');
  figura.className = 'video';
  figura.dataset.id = id;
  const video = document.createElement('video');
  Object.assign(video, { autoplay: true, muted: true, playsInline: true });
  const sobre = document.createElement('div');
  figura.append(video, sobre);
  return { figura, video, sobre };
}

function telaCheia(alvo: HTMLElement, { video }: Figura): void {
  if (alvo.requestFullscreen) alvo.requestFullscreen().catch(() => {});
  // O iPhone só põe em tela cheia o próprio vídeo.
  else (video as { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
}

export function assistir(raiz: HTMLElement, eu: Eu, acoes: Acoes) {
  const tela = montar(
    raiz,
    'S S1 NV',
    `<div class="palco"></div>
    <div class="topo some">${MARCA}<div class="dir">${COPIAR}${acoes.transmitir ? TRANSMITIR : ''}</div></div>
    <div class="rodape some"><div class="titulo"></div><div class="minis"></div></div>`,
  );
  botaoDeApelido(tela, eu);
  const palco = achar(tela, '.palco');
  const titulo = achar(tela, '.titulo');
  const minis = achar(tela, '.minis');
  const figuras = new Map<string, Figura>();
  const miniaturas = new Map<string, HTMLElement>();
  const transmitir = tela.querySelector('[data-a=transmitir]');
  const copiar = achar(tela, '[data-a=copiar]');
  // O que é de quem transmite só entra no documento enquanto está no ar.
  let meu: { marca: Element; controles: ReturnType<typeof baloes>; figura: Figura; mini: HTMLElement } | null = null;

  function noAr() {
    if (meu) return meu;
    const marca = document.createElement('div');
    marca.innerHTML = MARCA_NO_AR;
    const figura = novaFigura(EU);
    const mini = document.createElement('div');
    mini.className = 'mini';
    mini.innerHTML = `<button type="button" class="ver" data-a="maior" aria-label="${SUA_TELA}"><video autoplay playsinline></video><span>${SUA_TELA}</span></button>`;
    achar<HTMLVideoElement>(mini, 'video').muted = true;
    meu = { marca: marca.firstElementChild as Element, controles: baloes(acoes.qualidade), figura, mini };
    copiar.before(meu.marca);
    transmitir?.remove();
    tela.append(meu.controles.no);
    return meu;
  }

  const fraca = internetFraca();

  function foraDoAr(): void {
    fraca.remove();
    meu?.marca.remove();
    meu?.controles.soltar();
    meu?.controles.no.remove();
    meu = null;
    if (transmitir && !transmitir.isConnected) copiar.after(transmitir);
  }

  const ligarVideo = (video: HTMLVideoElement, midia: MediaStream | null) => {
    if (video.srcObject !== midia) video.srcObject = midia;
  };

  const guardarTodos = () => {
    for (const [id, { video }] of figuras) guardar(id, video);
  };
  const relogio = setInterval(guardarTodos, GUARDAR_MS);

  let ultimo: Quadro = { transmissoes: [], vistas: [] };
  // O navegador recusou tocar com som sem um clique: tudo mudo até o botão.
  let bloqueado = false;
  const ligar = document.createElement('div');
  ligar.className = 'ligar';
  ligar.innerHTML = LIGAR;

  function soar(video: HTMLVideoElement, sim: boolean): void {
    const mudo = !sim || bloqueado;
    if (video.muted === mudo) return;
    video.muted = mudo;
    // Tirar o mudo sem permissão pausa o vídeo: o `play` diz, e a imagem volta muda.
    video.play().catch((erro: Error) => {
      if (erro.name !== 'NotAllowedError' || video.muted) return;
      bloqueado = true;
      desenhar(ultimo);
    });
  }

  // Um volume só, para o que estiver sendo ouvido.
  let volume = lerVolume();
  const ganho = amplificador();
  const ajustarVolume = () => {
    for (const { video } of figuras.values()) ganho.aplicar(video, volume);
    for (const barra of tela.querySelectorAll<HTMLInputElement>('.volume')) barra.title = `Volume ${Math.round(volume * 100)}%`;
  };
  tela.addEventListener('input', (evento) => {
    const barra = evento.target as HTMLInputElement;
    if (!barra.matches('.volume')) return;
    volume = Number(barra.value) / 100;
    ajustarVolume();
    guardarVolume(volume);
  });
  // O volume salvo acima de 100% só vale depois de um clique.
  tela.addEventListener('pointerup', () => ajustarVolume());

  // Muda só o ícone e o nome: o botão fica, e o foco com ele.
  function rotularSom(): void {
    for (const barra of tela.querySelectorAll<HTMLInputElement>('.volume')) {
      barra.hidden = bloqueado || barra.closest<HTMLElement>('[data-id]')?.dataset.id !== ultimo.ouvido;
      barra.value = String(Math.round(volume * 100));
    }
    for (const botao of tela.querySelectorAll<HTMLElement>('[data-a=som]')) {
      const ouve = !bloqueado && botao.closest<HTMLElement>('[data-id]')?.dataset.id === ultimo.ouvido;
      const rotulo = ouve ? 'Tirar o som' : 'Ouvir este';
      if (!mudou(botao, rotulo)) continue;
      botao.innerHTML = ic(ouve ? 'som' : 'mudo');
      botao.setAttribute('aria-label', rotulo);
      botao.title = rotulo;
    }
  }

  function figuraDe(vista: Vista, dele: Transmissao, varios: boolean, botaoDeSom: boolean): HTMLElement {
    const item = figuras.get(vista.id) ?? novaFigura(vista.id);
    figuras.set(vista.id, item);
    const { figura, video, sobre } = item;
    ligarVideo(video, vista.midia);
    // Pausado, o vídeo guarda o último quadro mesmo com a conexão fechada.
    if (vista.estado === 'voltando') {
      video.pause();
      figura.classList.add('voltando');
    } else {
      if (figura.classList.contains('voltando')) video.play().catch(() => {});
      figura.classList.remove('voltando');
      soar(video, vista.midia !== null && vista.id === ultimo.ouvido);
    }
    const falhou = vista.estado === 'falhou';
    figura.classList.toggle('falha', falhou);
    if (mudou(sobre, JSON.stringify([varios, falhou, dele.apelido, dele.som, botaoDeSom]))) {
      sobre.innerHTML = `${falhou ? FALHA : ''}${
        varios
          ? `<figcaption class="some"><div class="linha"><strong class="nome"></strong>${dele.som ? '' : SEM_SOM}</div><div class="ctl">${botaoDeSom ? OUVIR : ''}${acao('cheia', 'cheia', 'Tela cheia')}${acao('tirar', 'x', 'Fechar este')}</div></figcaption>`
          : ''
      }`;
      if (varios) escrever(achar(sobre, '.nome'), dele.apelido);
    }
    return figura;
  }

  // Com um vídeo só, o nome de quem transmite é o título do filme.
  function tituloDe(dele: Transmissao | undefined, eNoAr: boolean, botaoDeSom: boolean): void {
    if (!mudou(titulo, JSON.stringify(dele ? [dele.id, dele.apelido, dele.som, eNoAr, botaoDeSom] : null))) return;
    // No ar, os controles de baixo são os balões: o som do amigo vai ao lado do nome, sem ganhar altura.
    const som = botaoDeSom ? OUVIR : '';
    const ctl = eNoAr ? '' : `<div class="ctl">${som}${acao('cheia', 'cheia', 'Tela cheia')}</div>`;
    const aviso = !dele || dele.som || dele.id === EU ? '' : SEM_SOM;
    titulo.innerHTML = dele ? `${ctl}<div class="linha"><h2 class="nome"></h2>${aviso}${eNoAr ? som : ''}</div>` : '';
    titulo.dataset.id = dele?.id ?? '';
    if (dele) escrever(achar(titulo, '.nome'), dele.apelido);
  }

  function miniDe(dele: Transmissao, cabeMais: boolean): HTMLElement {
    let mini = miniaturas.get(dele.id);
    if (!mini) {
      mini = document.createElement('div');
      mini.className = 'mini';
      mini.dataset.id = dele.id;
      mini.innerHTML = `<button type="button" class="ver" data-a="ver"><span></span></button><button type="button" class="bt junto" data-a="junto">${ic('mais')}</button>`;
      miniaturas.set(dele.id, mini);
    }
    const ver = achar(mini, '.ver');
    ver.setAttribute('aria-label', `Ver ${dele.apelido}`);
    escrever(achar(ver, 'span'), dele.apelido);
    const quadro = ultimos.get(dele.id);
    if (quadro && quadro.parentElement !== ver) ver.prepend(quadro);
    const junto = achar(mini, '.junto');
    junto.setAttribute('aria-label', `Ver ${dele.apelido} junto`);
    junto.title = `Ver ${dele.apelido} junto`;
    junto.hidden = !cabeMais;
    return mini;
  }

  // O título encolhe até caber, sempre a partir do tamanho cheio.
  const ajustar = () => {
    for (const nome of tela.querySelectorAll<HTMLElement>('h2.nome')) encolher(nome);
  };

  tela.addEventListener('click', (evento) => {
    const alvo = (evento.target as Element).closest<HTMLElement>('[data-a]');
    if (!alvo) return;
    const id = alvo.closest<HTMLElement>('[data-id]')?.dataset.id ?? '';
    const { a } = alvo.dataset;
    guardarTodos(); // antes de a imagem sair da tela
    const destravar = bloqueado && ['ligar', 'som', 'ver', 'junto'].includes(a as string);
    // Travado, o botão da vista que já seria ouvida só destrava: trocar desligaria o som.
    const soLiga = destravar && (a === 'ligar' || (a === 'som' && id === ultimo.ouvido));
    if (destravar) bloqueado = false;
    if (soLiga) desenhar(ultimo);
    else if (a === 'som') {
      acoes.som?.(id);
      if (destravar) desenhar(ultimo);
    } else if (a === 'copiar') copiarLink();
    else if (a === 'transmitir') acoes.transmitir?.();
    else if (a === 'ver') acoes.ver(id);
    else if (a === 'junto') acoes.junto(id);
    else if (a === 'tirar') acoes.tirar(id);
    else if (a === 'denovo') acoes.tentarDeNovo(id);
    else if (a === 'parar') acoes.parar?.();
    else if (a === 'maior') acoes.maior?.();
    else if (a === 'cheia') {
      const figura = figuras.get(id);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      // Com um vídeo só, o nome e os controles vão junto; com vários, a figura já tem a legenda.
      else if (figura) telaCheia(figuras.size > 1 ? figura.figura : tela, figura);
    }
  });
  // Os controles somem parados, mesmo sem o mouse nunca ter se mexido; o foco de teclado é o CSS que segura.
  let parado: ReturnType<typeof setTimeout>;
  const dormir = () => {
    if (tela.querySelector(BALAO_ABERTO)) parado = setTimeout(dormir, PARADO_MS);
    else tela.classList.add('quieto');
  };
  let soMostra = false; // o toque que acorda não aperta o que estava escondido
  const acordar = (evento?: Event) => {
    if (evento?.type === 'pointerdown') {
      soMostra = (evento as PointerEvent).pointerType === 'touch' && tela.classList.contains('quieto');
    }
    clearTimeout(parado);
    tela.classList.remove('quieto');
    parado = setTimeout(dormir, PARADO_MS);
  };
  for (const evento of MEXEU) addEventListener(evento, acordar);
  acordar();
  tela.addEventListener(
    'click',
    (evento) => {
      // "Ativar o som" nunca se esconde: o primeiro toque já vale.
      if (soMostra && !(evento.target as Element).closest('.ligar')) evento.stopPropagation();
      soMostra = false;
    },
    true,
  );

  const rotular = () => {
    const rotulo = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia';
    for (const botao of tela.querySelectorAll<HTMLElement>('[data-a=cheia]')) {
      botao.setAttribute('aria-label', rotulo);
      botao.title = rotulo;
    }
  };
  document.addEventListener('fullscreenchange', rotular);

  const aoRedimensionar = () => ajustar();
  addEventListener('resize', aoRedimensionar);
  document.fonts.ready.then(ajustar);

  function desenhar(quadro: Quadro): void {
    ultimo = quadro;
    const { transmissoes, vistas, noAr: estado = null, semOuvir = false } = quadro;
    const botaoDeSom = (t: Transmissao) => t.som && t.id !== EU && !semOuvir && acoes.som !== undefined;
    tela.classList.toggle('cel', celular.matches);
    tela.classList.toggle('V', estado !== null);
    tela.classList.toggle('V1', estado !== null);
    if (!estado) foraDoAr();
    const deQuem = (id: string) => transmissoes.find((t) => t.id === id);
    const noPalco = estado?.grande
      ? []
      : vistas.flatMap((v) => {
          const dele = deQuem(v.id);
          return dele ? [{ vista: v, dele }] : [];
        });
    const varios = noPalco.length > 1;
    const naPalco = noPalco.map(({ vista, dele }) => figuraDe(vista, dele, varios, botaoDeSom(dele)));

    let sozinho = varios ? undefined : noPalco[0]?.dele;
    let propria: HTMLElement | null = null;
    if (estado) {
      const { controles, figura, mini } = noAr();
      controles.desenhar(estado.plateia, estado.qualidade);
      if (!estado.fraca) fraca.remove();
      else if (!fraca.isConnected) tela.append(fraca);
      ligarVideo(figura.video, estado.grande ? estado.midia : null);
      ligarVideo(achar(mini, 'video'), estado.grande ? null : estado.midia);
      if (estado.grande) {
        naPalco.push(figura.figura);
        sozinho = { id: EU, apelido: SUA_TELA, som: false };
      } else propria = mini;
    }

    ordenar(palco, naPalco);
    palco.className = `palco n${naPalco.length}`;
    for (const id of figuras.keys()) if (!noPalco.some((p) => p.vista.id === id)) figuras.delete(id);
    tituloDe(sozinho, estado !== null, sozinho !== undefined && botaoDeSom(sozinho));

    for (const id of ultimos.keys()) if (!deQuem(id)) ultimos.delete(id);
    const fora = transmissoes.filter((t) => !noPalco.some((p) => p.vista.id === t.id));
    const dosOutros = fora.map((t) => miniDe(t, noPalco.length < MAXIMO_DE_VISTAS));
    ordenar(minis, propria ? [propria, ...dosOutros] : dosOutros);
    if (bloqueado && quadro.ouvido) {
      if (!ligar.isConnected) tela.append(ligar);
    } else ligar.remove();
    rotular();
    rotularSom();
    ajustarVolume();
    ajustar();
  }

  return {
    tela,
    desenhar,
    soltar(): void {
      clearInterval(relogio);
      ganho.fechar();
      clearTimeout(parado);
      meu?.controles.soltar();
      for (const evento of MEXEU) removeEventListener(evento, acordar);
      removeEventListener('resize', aoRedimensionar);
      document.removeEventListener('fullscreenchange', rotular);
    },
  };
}
