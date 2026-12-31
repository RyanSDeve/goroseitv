// Rodada 4: Sala sem ninguém no ar. Três organizações dentro da identidade B.
{
  const copiar = (cls = '', texto = '') => `<button type="button" class="bt ${cls}" data-copiar ${texto ? '' : 'aria-label="Copiar link" title="Copiar link"'}>${ic('link')}${texto ? `<span>${texto}</span>` : ''}</button>`;
  const transmitir = (cls = '') => `<button type="button" class="bt forte ${cls}">${ic('tela')}Transmitir</button>`;
  const aviso = (e) => (e === 'queda' ? '<div class="faixa-aviso" role="alert">Sem conexão. Tentando voltar…</div>' : '');
  const espera = 'Deixe aberto: o vídeo aparece sozinho.';

  window.R4 = {
    id: 'r4', nome: 'Sala: ninguém no ar',
    grupos: { e: ['Situação', [['sozinho', 'Ninguém no ar'], ['queda', 'Sem internet']]] },
    variacoes: [
      {
        id: 'A', cls: 'N N1', nome: 'Cartaz', premissa: 'Igual à entrada que você escolheu: o título grande no canto de baixo, o botão logo embaixo dele e os cinco em vermelho apagado. Parece que a entrada só virou a sala. No celular, os cinco no meio e o botão perto do dedão.',
        cores: [['Sala apagada', '#0d0506'], ['Poltrona', '#2a0d11'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']],
        tela(e, a) {
          const pc = a === 'pc';
          return `<i class="figs arte"></i><div class="topo">${marca()}</div><div class="bloco"><h1>Ninguém no ar</h1><p>${espera}</p><div class="fila">${pc ? transmitir() + copiar('', 'Copiar link') : copiar('forte', 'Chamar os amigos')}</div></div>${aviso(e)}`;
        },
      },
      {
        id: 'B', cls: 'N N2', nome: 'Telão aceso (escolhida)', premissa: 'O cinema esperando o filme: telão vermelho no meio com o aviso, os cinco na primeira fila de frente para ele e os botões no canto de cima, onde ficam quando tem alguém no ar. Nada muda de lugar quando a transmissão começa.',
        cores: [['Sala apagada', '#0d0506'], ['Telão', '#c42a37'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']],
        tela(e, a) {
          const pc = a === 'pc';
          return `<div class="topo">${marca()}<div class="dir">${pc ? copiar() + transmitir() : ''}</div></div><div class="telao"><h1>Ninguém no ar</h1><p>${espera}</p></div><i class="figs plateia"></i>${pc ? '' : `<div class="base">${copiar('forte', 'Chamar os amigos')}</div>`}${aviso(e)}`;
        },
      },
      {
        id: 'C', cls: 'N N3', nome: 'O telão é o botão', premissa: 'Não tem o que assistir, então a tela inteira vira o convite para começar: o telão é um botão gigante. No celular, que não transmite, ele chama os amigos.',
        cores: [['Sala apagada', '#0d0506'], ['Telão', '#c42a37'], ['Poltrona', '#2a0d11'], ['Texto', '#fff4f1']],
        tela(e, a) {
          const pc = a === 'pc';
          const dentro = `${ic(pc ? 'tela' : 'link')}<strong>${pc ? 'Começar a sessão' : 'Chamar os amigos'}</strong><span class="sub">${pc ? 'Ninguém no ar. Clique para transmitir a sua tela.' : 'Ninguém no ar. Toque para copiar o link.'}</span>`;
          return `<div class="topo">${marca()}${pc ? copiar() : ''}</div><button type="button" class="telao" ${pc ? '' : 'data-copiar'}>${dentro}</button><i class="figs plateia"></i>${aviso(e)}`;
        },
      },
    ],
  };
  // Só o desenho: o botão confirma que copiaria.
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('.N [data-copiar]');
    const alvo = b?.querySelector('span:not(.sub), strong');
    if (b && !alvo) b.innerHTML = '<span>Copiado</span>';
    if (alvo) alvo.textContent = 'Link copiado';
  });
}
