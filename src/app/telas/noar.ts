// Você no ar (R11, variação A, Balões): o que só quem transmite vê (RN-16). Só existe no PC.
import { PADRAO, type Qualidade } from '../../regras/qualidade';
import { botaoDeApelido, type Eu } from './apelido';
import { achar, copiarLink, ic, MARCA, montar } from './pecas';

export const MARCA_NO_AR = '<span class="noar"><i></i><span><span class="longo">Você está </span>no ar</span></span>';

const RESOLUCOES = ['720p', '1080p', 'original'] as const;
const QUADROS = [30, 60] as const;
const nomeDa = (resolucao: Qualidade['resolucao']) => (resolucao === 'original' ? 'Original' : resolucao);

const opcoes = (chave: 'res' | 'fps', valores: readonly (string | number)[], rotulo: (valor: never) => string) =>
  `<div class="seg" role="group">${valores.map((v) => `<button type="button" class="bt" data-${chave}="${v}">${rotulo(v as never)}</button>`).join('')}</div>`;

const BALOES = `<div class="fileira">
  <div class="ancora"><button type="button" class="bt" aria-describedby="quem-assiste">${ic('gente')}<span></span></button><div class="pop" id="quem-assiste" role="tooltip"></div></div>
  <span class="bt semsom-b">${ic('mudo')}<span>Sem som</span></span>
  <div class="ancora qual"><button type="button" class="bt" aria-expanded="false" title="Qualidade">${ic('fps')}<span></span></button><div class="pop" role="group" aria-label="Qualidade" hidden><b>Resolução</b>${opcoes('res', RESOLUCOES, nomeDa)}<b>Quadros</b>${opcoes('fps', QUADROS, (v: number) => `${v} fps`)}</div></div>
  <button type="button" class="bt forte" data-a="parar">${ic('parar')}<span>Parar</span></button>
</div>`;

// RN-15: a internet de quem transmite não está aguentando.
export function internetFraca(): HTMLElement {
  const no = document.createElement('div');
  no.className = 'alerta';
  no.setAttribute('role', 'status');
  no.textContent = 'Sua internet está fraca. A imagem baixou sozinha e volta quando melhorar.';
  return no;
}

export function baloes(escolher: (qualidade: Qualidade) => void = () => {}) {
  const no = document.createElement('div');
  no.className = 'baloes some';
  no.innerHTML = BALOES;
  const quantos = achar(no, '.ancora button span');
  const lista = achar(no, '.pop');
  let antes: string | null = null;

  // A qualidade abre no clique, em cima do seu botão, e fecha no Esc ou no clique fora.
  const ancora = achar(no, '.qual');
  const abrir = achar<HTMLButtonElement>(ancora, '[aria-expanded]');
  const caixa = achar(ancora, '.pop');
  let atual = PADRAO;

  const fora = (evento: Event) => {
    if (!ancora.contains(evento.target as Node)) mostrar(false);
  };
  const tecla = (evento: KeyboardEvent) => {
    if (evento.key !== 'Escape') return;
    mostrar(false);
    abrir.focus();
  };
  function mostrar(sim: boolean): void {
    caixa.hidden = !sim;
    abrir.setAttribute('aria-expanded', String(sim));
    abrir.classList.toggle('aberto', sim);
    const ouvir = sim ? 'addEventListener' : 'removeEventListener';
    document[ouvir]('pointerdown', fora);
    document[ouvir]('keydown', tecla as EventListener);
  }
  abrir.addEventListener('click', () => mostrar(Boolean(caixa.hidden)));
  caixa.addEventListener('click', (evento) => {
    const { res, fps } = (evento.target as Element).closest<HTMLElement>('button')?.dataset ?? {};
    if (res) escolher({ ...atual, resolucao: res as Qualidade['resolucao'] });
    if (fps) escolher({ ...atual, fps: Number(fps) as Qualidade['fps'] });
  });

  function marcar(qualidade: Qualidade): void {
    atual = qualidade;
    const texto = `${nomeDa(qualidade.resolucao)} ${qualidade.fps}`;
    achar(abrir, 'span').textContent = texto;
    abrir.setAttribute('aria-label', texto);
    for (const botao of caixa.querySelectorAll<HTMLElement>('button')) {
      const { res, fps } = botao.dataset;
      botao.setAttribute('aria-pressed', String(res ? res === qualidade.resolucao : Number(fps) === qualidade.fps));
    }
  }

  return {
    no,
    soltar: () => mostrar(false),
    desenhar(plateia: readonly string[], qualidade: Qualidade = PADRAO): void {
      marcar(qualidade);
      const assinatura = JSON.stringify(plateia);
      if (assinatura === antes) return;
      antes = assinatura;
      quantos.textContent = `${plateia.length} assistindo`;
      lista.innerHTML = plateia.length
        ? '<b>Assistindo você</b>'
        : '<b>Ninguém assistindo</b><span class="mut">Nada é enviado enquanto for assim.</span>';
      for (const apelido of plateia) {
        const pessoa = document.createElement('span');
        pessoa.className = 'pessoa';
        pessoa.textContent = apelido;
        pessoa.title = apelido;
        lista.append(pessoa);
      }
    },
  };
}

export function saiu(raiz: HTMLElement, eu: Eu, acoes: { aoVoltar: () => void; aoTransmitir: () => void }): HTMLElement {
  const tela = montar(
    raiz,
    'S V NV',
    `<div class="topo">${MARCA}<div class="dir"><button type="button" class="bt" data-copiar aria-label="Copiar link" title="Copiar link">${ic('link')}</button></div></div>
    <div class="fim"><h1>Você saiu do ar</h1><button type="button" class="bt forte">Transmitir de novo</button><button type="button" class="bt" data-voltar>Voltar à sala</button></div>`,
  );
  achar(tela, '[data-copiar]').addEventListener('click', copiarLink);
  achar(tela, '.forte').addEventListener('click', acoes.aoTransmitir);
  achar(tela, '[data-voltar]').addEventListener('click', acoes.aoVoltar);
  botaoDeApelido(tela, eu);
  return tela;
}
