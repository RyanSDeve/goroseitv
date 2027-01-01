// Quem está no ar (R3, variação A, Tela inteira): de um a quatro vídeos e, no canto, os outros em miniatura.
// A tela fica de pé enquanto durar: o <video> de cada pessoa nunca é recriado, senão a imagem pisca.
import type { EstadoDaVista } from '../video/espectador';
import { botaoDeApelido, type Eu } from './apelido';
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
}

export interface Acoes {
  ver: (id: string) => void;
  junto: (id: string) => void;
  tirar: (id: string) => void;
  tentarDeNovo: (id: string) => void;
  transmitir?: () => void; // sem isto, esta pessoa só assiste
}

const MAXIMO_DE_VISTAS = 4;
const LARGURA_DO_QUADRO = 344; // o dobro da miniatura
const GUARDAR_MS = 2000;
const PARADO_MS = 2500;
// Com um balão aberto, os controles ficam.
const BALAO_ABERTO = '.balao, .ancora:hover > [role=tooltip]';
const MEXEU = ['pointermove', 'pointerdown', 'keydown'] as const;

const COPIAR = `<button type="button" class="bt" data-a="copiar" aria-label="Copiar link" title="Copiar link">${ic('link')}</button>`;
const TRANSMITIR = `<button type="button" class="bt forte" data-a="transmitir">${ic('tela')}Transmitir</button>`;
const SEM_SOM = '<span class="semsom">Sem som</span>';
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

function telaCheia({ figura, video }: Figura): void {
  if (figura.requestFullscreen) figura.requestFullscreen().catch(() => {});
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

  const guardarTodos = () => {
    for (const [id, { video }] of figuras) guardar(id, video);
  };
  const relogio = setInterval(guardarTodos, GUARDAR_MS);

  function figuraDe(vista: Vista, dele: Transmissao, varios: boolean): HTMLElement {
    const item = figuras.get(vista.id) ?? novaFigura(vista.id);
    figuras.set(vista.id, item);
    const { figura, video, sobre } = item;
    if (video.srcObject !== vista.midia) video.srcObject = vista.midia;
    const falhou = vista.estado === 'falhou';
    figura.classList.toggle('falha', falhou);
    if (mudou(sobre, JSON.stringify([varios, falhou, dele.apelido, dele.som]))) {
      sobre.innerHTML = `${falhou ? FALHA : ''}${
        varios
          ? `<figcaption class="some"><div class="linha"><strong class="nome"></strong>${dele.som ? '' : SEM_SOM}</div><div class="ctl">${acao('cheia', 'cheia', 'Tela cheia')}${acao('tirar', 'x', 'Fechar este')}</div></figcaption>`
          : ''
      }`;
      if (varios) escrever(achar(sobre, '.nome'), dele.apelido);
    }
    return figura;
  }

  // Com um vídeo só, o nome de quem transmite é o título do filme.
  function tituloDe(dele: Transmissao | undefined): void {
    if (!mudou(titulo, JSON.stringify(dele ? [dele.id, dele.apelido, dele.som] : null))) return;
    titulo.innerHTML = dele
      ? `<div class="ctl">${acao('cheia', 'cheia', 'Tela cheia')}</div><div class="linha"><h2 class="nome"></h2>${dele.som ? '' : SEM_SOM}</div>`
      : '';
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
    if (a === 'copiar') copiarLink();
    else if (a === 'transmitir') acoes.transmitir?.();
    else if (a === 'ver') acoes.ver(id);
    else if (a === 'junto') acoes.junto(id);
    else if (a === 'tirar') acoes.tirar(id);
    else if (a === 'denovo') acoes.tentarDeNovo(id);
    else if (a === 'cheia') {
      const figura = figuras.get(id);
      if (figura) telaCheia(figura);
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
      if (soMostra) evento.stopPropagation();
      soMostra = false;
    },
    true,
  );

  const aoRedimensionar = () => ajustar();
  addEventListener('resize', aoRedimensionar);
  document.fonts.ready.then(ajustar);

  return {
    tela,
    desenhar({ transmissoes, vistas }: Quadro): void {
      tela.classList.toggle('cel', celular.matches);
      const deQuem = (id: string) => transmissoes.find((t) => t.id === id);
      const noPalco = vistas.flatMap((v) => {
        const dele = deQuem(v.id);
        return dele ? [{ vista: v, dele }] : [];
      });
      const varios = noPalco.length > 1;

      ordenar(
        palco,
        noPalco.map(({ vista, dele }) => figuraDe(vista, dele, varios)),
      );
      palco.className = `palco n${noPalco.length}`;
      for (const id of figuras.keys()) if (!noPalco.some((p) => p.vista.id === id)) figuras.delete(id);
      tituloDe(varios ? undefined : noPalco[0]?.dele);

      for (const id of ultimos.keys()) if (!deQuem(id)) ultimos.delete(id);
      const fora = transmissoes.filter((t) => !noPalco.some((p) => p.vista.id === t.id));
      ordenar(
        minis,
        fora.map((t) => miniDe(t, noPalco.length < MAXIMO_DE_VISTAS)),
      );
      ajustar();
    },
    soltar(): void {
      clearInterval(relogio);
      clearTimeout(parado);
      for (const evento of MEXEU) removeEventListener(evento, acordar);
      removeEventListener('resize', aoRedimensionar);
    },
  };
}
