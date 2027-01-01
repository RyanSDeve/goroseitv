// Toca o PCM do ajudante (16 bits, 48 kHz, estéreo). Guarda 50 ms antes de começar; acumulou, descarta o velho.

export {}; // módulo: os nomes daqui não vazam para o resto do app

declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(nome: string, classe: new () => AudioWorkletProcessor): void;

const GUARDAR = 2400; // quadros: 50 ms
const CHEIA = 9600; // 200 ms

class Fila extends AudioWorkletProcessor {
  private pedacos: Int16Array[] = [];
  private quadros = 0; // ainda por tocar
  private posicao = 0; // dentro do primeiro pedaço
  private tocando = false;

  constructor() {
    super();
    this.port.onmessage = ({ data }) => {
      if (!(data instanceof ArrayBuffer) || !data.byteLength || data.byteLength % 4) return;
      this.pedacos.push(new Int16Array(data));
      this.quadros += data.byteLength / 4;
      if (this.quadros > CHEIA) this.descartar(this.quadros - GUARDAR);
    };
  }

  private descartar(sobra: number): void {
    let falta = sobra;
    while (falta > 0) {
      const resto = (this.pedacos[0] as Int16Array).length / 2 - this.posicao;
      const joga = Math.min(resto, falta);
      falta -= joga;
      this.quadros -= joga;
      this.posicao += joga;
      if (joga === resto) this.proximo();
    }
  }

  private proximo(): void {
    this.pedacos.shift();
    this.posicao = 0;
  }

  process(_: Float32Array[][], saidas: Float32Array[][]): boolean {
    const [esquerda, direita] = saidas[0] as [Float32Array, Float32Array];
    if (!this.tocando && this.quadros < GUARDAR) return true;
    this.tocando = true;
    for (let i = 0; i < esquerda.length; i++) {
      const pedaco = this.pedacos[0];
      if (!pedaco) {
        this.tocando = false; // junta 50 ms de novo
        break;
      }
      esquerda[i] = (pedaco[this.posicao * 2] as number) / 32768;
      direita[i] = (pedaco[this.posicao * 2 + 1] as number) / 32768;
      this.quadros--;
      if (++this.posicao * 2 >= pedaco.length) this.proximo();
    }
    return true;
  }
}

registerProcessor('fila', Fila);
