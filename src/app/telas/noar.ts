// Você no ar (R11, variação A, Balões): o que só quem transmite vê (RN-16). Só existe no PC.
import { botaoDeApelido, type Eu } from './apelido';
import { achar, copiarLink, ic, MARCA, montar } from './pecas';

export const MARCA_NO_AR = '<span class="noar"><i></i><span><span class="longo">Você está </span>no ar</span></span>';

const BALOES = `<div class="fileira">
  <div class="ancora"><button type="button" class="bt" aria-describedby="quem-assiste">${ic('gente')}<span></span></button><div class="pop" id="quem-assiste" role="tooltip"></div></div>
  <span class="bt semsom-b">${ic('mudo')}<span>Sem som</span></span>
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

export function baloes() {
  const no = document.createElement('div');
  no.className = 'baloes some';
  no.innerHTML = BALOES;
  const quantos = achar(no, '.ancora button span');
  const lista = achar(no, '.pop');
  let antes: string | null = null;

  return {
    no,
    desenhar(plateia: readonly string[]): void {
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
