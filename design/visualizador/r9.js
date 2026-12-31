// Antes de transmitir e ajudante de som (só PC). Três organizações de cada.
{
  const topo = () => `<div class="topo">${marca()}</div>`;
  const bt = (cls, texto) => `<button type="button" class="bt ${cls}">${texto}</button>`;
  const sala = () => `<div class="atras">${jogo(GENTE[1])}</div>`;
  const cores = [['Sala apagada', '#0d0506'], ['Poltrona', '#2a0d11'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']];
  const NOTA = '<svg class="nota" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>';
  const DICA = 'Deixe o jogo em <b>janela sem bordas</b>. O navegador vai pedir para você escolher a janela.';
  const PORQUE = 'Sem ajuda, a voz do Discord iria junto e seus amigos se ouviriam. O ajudante de som tira só o Discord. Instala uma vez.';
  const ESPERA = 'Abra o arquivo que baixou. Se o Windows avisar que não conhece o programa, clique em Mais informações e em Executar assim mesmo.';
  const botoesSom = (e, forte = 'forte', fraco = '') => (e === 'oferta' ? bt(forte, 'Instalar e transmitir com som') + bt(fraco, 'Transmitir sem som') : `<div class="roda" role="status"><i></i>Esperando o ajudante…</div>${bt(fraco, 'Transmitir sem som')}`);
  const tituloSom = (e) => (e === 'oferta' ? 'Quer mandar o som do jogo?' : 'Falta abrir o ajudante');
  const textoSom = (e) => (e === 'oferta' ? PORQUE : ESPERA);
  const semBordas = () => `<div class="janela" aria-hidden="true">${jogo(GENTE[0])}</div>`;
  const lista = () => `<div class="janela lista" aria-hidden="true">${GENTE.slice(1, 4).map((g, i) => jogo(g, i === 0 ? 'sim' : '')).join('')}</div>`;

  window.R9 = {
    id: 'r9', nome: 'Antes de transmitir', soPc: true, grupos: { e: ['Situação', [['so', 'Primeira vez']]] },
    variacoes: [
      { id: 'A', cls: 'T AN1', nome: 'No telão', premissa: 'A cena do telão com os cinco na plateia, que você já escolheu para ninguém no ar. O aviso vai no telão e um botão só abre a escolha da janela.', cores,
        tela: () => `${topo()}<div class="telao"><h1>Antes de começar</h1><p>O navegador vai pedir para você escolher a janela.</p><div class="fila">${bt('claro', 'Escolher janela')}${bt('vazado', 'Cancelar')}</div></div><i class="figs plateia"></i>` },
      { id: 'B', cls: 'T AN2', nome: 'Caixa sobre a sala', premissa: 'Você não sai de onde está: a sala escurece atrás e aparece uma caixa pequena. É a mais rápida de passar.', cores,
        tela: () => `${sala()}${topo()}<div class="caixa"><h2>Antes de começar</h2><p>${DICA}</p><div class="fila">${bt('forte', 'Escolher janela')}${bt('', 'Cancelar')}</div></div>` },
      { id: 'C', cls: 'T AN3', nome: 'Dois passos', premissa: 'Os gorosei apagados atrás e os dois passos lado a lado, com um desenho do que fazer no jogo. Explica mais para quem nunca ouviu falar em janela sem bordas.', cores,
        tela: () => `<i class="figs fundo"></i>${topo()}<div class="centro"><h1>Antes de começar</h1><ol class="passos"><li>${semBordas()}<strong>1. No jogo</strong><span>Vídeo, modo de tela: janela sem bordas.</span></li><li>${lista()}<strong>2. Aqui</strong><span>Escolha a janela do jogo na lista do navegador.</span></li></ol><div class="fila">${bt('forte', 'Escolher janela')}${bt('', 'Cancelar')}</div></div>` },
    ],
  };
  window.R10 = {
    id: 'r10', nome: 'Ajudante de som', soPc: true, grupos: { e: ['Situação', [['oferta', 'Sem o ajudante'], ['espera', 'Instalando']]] },
    variacoes: [
      { id: 'A', cls: 'T SO1', nome: 'Aviso grande', premissa: 'No mesmo desenho da sala trancada: um símbolo grande, a pergunta, o motivo e os dois caminhos, com os gorosei apagados atrás.', cores,
        tela: (e) => `<i class="figs fundo"></i>${topo()}<div class="centro">${NOTA}<h1>${tituloSom(e)}</h1><p>${textoSom(e)}</p><div class="fila">${botoesSom(e)}</div></div>` },
      { id: 'B', cls: 'T SO2', nome: 'Caixa sobre a sala', premissa: 'Uma caixa sobre a sala escurecida, na sequência da escolha da janela, com os botões um embaixo do outro.', cores,
        tela: (e) => `${sala()}${topo()}<div class="caixa"><h2>${tituloSom(e)}</h2><p>${textoSom(e)}</p><div class="pilha">${botoesSom(e)}</div></div>` },
      { id: 'C', cls: 'T SO3', nome: 'Com ou sem', premissa: 'A tela se parte em duas escolhas do mesmo tamanho: com o som do jogo, em vermelho, e sem som, no escuro. Dá para decidir sem ler o texto todo.', cores,
        tela: (e) => `<div class="lado com">${NOTA}<h1>${e === 'oferta' ? 'Com o som do jogo' : 'Falta abrir o ajudante'}</h1><p>${e === 'oferta' ? 'Instala o ajudante uma vez. Ele deixa a voz do Discord de fora.' : ESPERA}</p>${e === 'oferta' ? bt('claro', 'Instalar e transmitir') : '<div class="roda" role="status"><i></i>Esperando o ajudante…</div>'}</div><div class="lado sem"><i class="figs"></i><h1>Sem som</h1><p>Vai só a imagem. Todos veem o aviso "sem som".</p>${bt('', 'Transmitir sem som')}</div>${topo()}` },
    ],
  };
}
