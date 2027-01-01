// A entrada (R2, variação A, Cartaz): o apelido é digitado como título do filme. A senha é da fase 3.
import { limparApelido } from '../../regras/apelido';
import { aparelhoDoNavegador } from '../rede/aparelho';
import { achar, cortarApelido, encolher, MARCA, montar, toast } from './pecas';

interface Opcoes {
  valor?: string;
  aoEntrar: (apelido: string) => void;
}

export function entrada(raiz: HTMLElement, { valor = '', aoEntrar }: Opcoes): void {
  const tela = montar(
    raiz,
    'E E1',
    `<i class="figs arte"></i><div class="topo">${MARCA}</div>
    <form class="ficha">
      <label class="campo titulo"><span>Seu apelido</span><input class="apelido" placeholder="Digite aqui" maxlength="256" autocomplete="off" spellcheck="false"></label>
      <div class="fila"><button type="submit" class="bt forte entrar">Entrar</button></div>
    </form>`,
  );
  const campo = achar<HTMLInputElement>(tela, 'input');
  const ajustar = () => {
    campo.title = campo.value;
    encolher(campo);
  };
  campo.value = valor;
  ajustar();
  document.fonts.ready.then(ajustar);
  cortarApelido(campo); // antes de ajustar: o tamanho é o do nome que fica
  campo.addEventListener('input', ajustar);
  campo.addEventListener('compositionend', ajustar);
  // No celular, o foco abriria o teclado por cima da tela.
  if (aparelhoDoNavegador() === 'pc') campo.focus();
  achar(tela, 'form').addEventListener('submit', (evento) => {
    evento.preventDefault(); // o apelido nunca vai para o endereço
    const apelido = limparApelido(campo.value);
    if (apelido) return aoEntrar(apelido);
    campo.focus();
    toast('Digite um apelido');
  });
}
