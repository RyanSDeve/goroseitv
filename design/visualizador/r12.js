// Área do dono: entrar e a tela Agora. Três organizações de cada.
{
  const topo = (extra = '') => `<div class="topo">${marca()}${extra}</div>`;
  const b = (cls, texto) => `<button type="button" class="bt ${cls}">${texto}</button>`;
  const cores = [['Sala apagada', '#0d0506'], ['Poltrona', '#2a0d11'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']];
  const CHAVE = '<svg class="chave" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l3 3M14 9l2 2"/></svg>';

  const entrada = (e) => {
    const primeira = e === 'primeira' || e === 'codigo';
    return {
      t: primeira ? 'Cadastrar este aparelho' : 'Área do dono',
      p: primeira ? 'Digite o código do dono. Depois disso, é só o Windows Hello ou o celular.' : 'Entre com o Windows Hello ou o celular.',
      campo: primeira ? `<label class="campo"><span>Código do dono</span><input type="password" ${e === 'codigo' ? 'value="gorosei" aria-invalid="true"' : ''}></label>` : '',
      erro: e === 'codigo' ? '<p class="erro" role="alert">Código errado.</p>' : e === 'falhou' ? '<p class="erro" role="alert">Não reconheci este aparelho. Tente de novo.</p>' : '',
      botoes: primeira ? b('forte', 'Cadastrar') : b('forte', 'Entrar') + b('', 'Cadastrar outro aparelho'),
    };
  };

  window.R12 = {
    id: 'r12', nome: 'Dono: entrar',
    grupos: { e: ['Situação', [['entrar', 'Aparelho conhecido'], ['falhou', 'Não reconheceu'], ['primeira', 'Primeira vez'], ['codigo', 'Código errado']]] },
    variacoes: [
      { id: 'A', cls: 'D DE1', nome: 'Cartaz', premissa: 'No desenho da entrada que você escolheu: título grande no canto de baixo, o botão logo embaixo e os cinco apagados ao lado.', cores,
        tela: (e) => { const x = entrada(e); return `<i class="figs arte"></i>${topo()}<div class="bloco"><h1>${x.t}</h1><p>${x.p}</p>${x.campo}${x.erro}<div class="fila">${x.botoes}</div></div>`; } },
      { id: 'B', cls: 'D DE2', nome: 'Chave no centro', premissa: 'No desenho da sala trancada: uma chave grande no meio, o motivo embaixo e os cinco apagados atrás.', cores,
        tela: (e) => { const x = entrada(e); return `<i class="figs fundo"></i>${topo()}<div class="centro">${CHAVE}<h1>${x.t}</h1><p>${x.p}</p>${x.campo}${x.erro}<div class="fila">${x.botoes}</div></div>`; } },
      { id: 'C', cls: 'D DE3', nome: 'No telão', premissa: 'No telão vermelho, com os cinco na primeira fila, como um guarda-costas de cada lado da porta.', cores,
        tela: (e) => { const x = entrada(e); return `${topo()}<div class="telao"><h1>${x.t}</h1><p>${x.p}</p>${x.campo}${x.erro}<div class="fila">${x.botoes}</div></div><i class="figs plateia"></i>`; } },
    ],
  };

  const GENTE_DONO = [
    { n: 'Ryan (você)', o: 'Assistindo', no: false, eu: true }, { n: 'LEOAAAAAAAAAAAO', o: 'No ar há 42 min', no: true }, { n: 'Kaio', o: 'No ar há 8 min', no: true },
    { n: 'xX_NinaGamer_Xx', o: 'Assistindo', no: false }, { n: 'Téo', o: 'Aba escondida', no: false },
  ];
  const FORA = [{ n: 'Bia', o: 'Última vez ontem, 23:40' }, { n: 'Leo', o: 'Última vez há 6 dias' }];
  const lista = (e) => (e === 'so' ? GENTE_DONO.slice(0, 1) : GENTE_DONO);
  const abas = (cls = '') => `<nav class="abas ${cls}">${['Agora', 'Histórico', 'Segurança'].map((t, i) => `<button type="button" ${i ? '' : 'aria-current="page"'}>${t}</button>`).join('')}</nav>`;
  const voltar = () => b('', 'Voltar à sala');
  const trancada = (e) => (e === 'trancada' ? '<div class="faixa">Sala trancada: ninguém novo entra.</div>' : '');
  const acoes = (p) => (p.eu ? '' : `<div class="acoes">${p.no ? b('', 'Encerrar transmissão') : ''}${b('', 'Remover')}</div>`);
  const pessoa = (p, extra = acoes(p)) => `<li class="${p.no ? 'no' : ''}"><div class="quem"><strong title="${p.n}">${p.n}</strong><small>${p.o}</small></div>${extra}</li>`;
  const inativos = () => FORA.map((p) => pessoa(p, `<div class="acoes">${b('', 'Tirar o acesso')}</div>`)).join('');

  window.R13 = {
    id: 'r13', nome: 'Dono: Agora',
    grupos: { e: ['Situação', [['normal', 'Sala cheia de gente'], ['trancada', 'Sala trancada'], ['so', 'Só eu']]] },
    variacoes: [
      { id: 'A', cls: 'D DA1', nome: 'Créditos', premissa: 'Como os créditos de um filme: uma lista só, com o nome grande de cada um e os botões na mesma linha. As abas ficam em cima. Quem está no ar tem a marca vermelha.', cores,
        tela: (e) => `${topo(abas())}<main>${voltar()}${trancada(e)}<h2>Conectados agora (${lista(e).length})</h2><ul>${lista(e).map((p) => pessoa(p)).join('')}</ul><h2>Inativos</h2><ul>${inativos()}</ul></main>` },
      { id: 'B', cls: 'D DA2', nome: 'Duas colunas', premissa: 'Quem está no ar ganha destaque num painel vermelho à esquerda, porque é o que mais pede ação. Os outros e os inativos ficam à direita.', cores,
        tela: (e) => { const no = lista(e).filter((p) => p.no), resto = lista(e).filter((p) => !p.no); return `${topo(abas())}<main>${voltar()}${trancada(e)}<div class="colunas"><section class="ar"><h2>No ar</h2>${no.length ? `<ul>${no.map((p) => pessoa(p)).join('')}</ul>` : '<p>Ninguém transmitindo.</p>'}</section><section><h2>Na sala</h2><ul>${resto.map((p) => pessoa(p)).join('')}</ul><h2>Inativos</h2><ul>${inativos()}</ul></section></div></main>`; } },
      { id: 'C', cls: 'D DA3', nome: 'Gaveta sobre a sala', premissa: 'A área do dono abre como uma gaveta do lado direito, sem sair da sala: o jogo continua passando atrás enquanto você resolve.', cores,
        tela: (e) => `<div class="atras">${jogo(GENTE[0])}</div>${topo()}<aside><div class="cab">${abas()}${voltar()}</div>${trancada(e)}<h2>Conectados agora (${lista(e).length})</h2><ul>${lista(e).map((p) => pessoa(p)).join('')}</ul><h2>Inativos</h2><ul>${inativos()}</ul></aside>` },
    ],
  };
}
