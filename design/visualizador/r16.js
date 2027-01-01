// Navegação: como se chega à área do dono e como se troca o apelido, sem encher a sala.
{
  const NOMES = { ryan: 'Ryan', jon: 'LEOAAAAAAAAAAAO', w: 'W'.repeat(20), emoji: '🎮🔥 Téo 🌽' };
  const cores = [['Sala apagada', '#0d0506'], ['Poltrona', '#2a0d11'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']];
  const LAPIS = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/></svg>';
  const SETA = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const mexido = {}; // o que foi clicado, por variação
  const b = (a, dentro, cls = '', extra = '') => `<button type="button" class="bt ${cls}" data-nav="${a}" ${extra}>${dentro}</button>`;
  const campo = (nome) => `<form class="troca"><label><span>Seu apelido</span><input value="${nome}" maxlength="40"></label>${b('fechar', 'Salvar', 'forte')}</form>`;

  // A sala é a que você escolheu; aqui muda só o que fica em cima dela.
  const sala = (a, dir, esq = marca(), sobre = '', parado = false) => {
    const base = window.R3.variacoes[0].tela('um', a, 'vazio');
    const topo = `<div class="topo ${parado ? '' : 'some'}">${esq}<div class="dir">${dir}</div></div>`;
    return base.replace(/<div class="topo some">[\s\S]*?<\/div><\/div>(?=<div class="rodape)/, () => topo) + sobre;
  };
  const transmitir = (a) => (a === 'pc' ? bt('tela', '', 'forte', 'Transmitir') : '');
  const copiar = (a) => (a === 'pc' ? bt('link', '', '', 'Copiar link') : bt('link', 'Copiar link'));
  const estado = (v, e) => {
    const m = mexido[v] ?? (e === 'aberto' || e === 'apelido' ? e : null);
    return { aberto: m === 'aberto', apelido: m === 'apelido', dono: e !== 'amigo' };
  };

  window.R16 = {
    id: 'r16', nome: 'Navegação',
    grupos: {
      e: ['Situação', [['amigo', 'Um amigo'], ['dono', 'Você (dono)'], ['aberto', 'Depois do clique'], ['apelido', 'Trocando apelido']]],
      n: ['Apelido', [['ryan', 'Ryan'], ['jon', 'LEOAAAAAAAAAAAO'], ['w', '20 letras W'], ['emoji', 'Emoji']]],
    },
    variacoes: [
      {
        id: 'A', cls: 'S S1 NV NV1', nome: 'Apelido no canto', cores,
        premissa: 'Um botão com o seu apelido, no canto de cima. Ele abre um balão, como os de quem está no ar: trocar apelido e, só no seu aparelho, Área do dono.',
        tela(e, a, n) {
          const x = estado('A', e), nome = NOMES[n] ?? NOMES.ryan;
          const balao = x.apelido ? `<div class="balao">${campo(nome)}</div>`
            : x.aberto ? `<div class="balao">${b('apelido', `${LAPIS}Trocar apelido`, 'item')}${x.dono ? b('ir', 'Área do dono', 'item') : ''}</div>` : '';
          const eu = `<div class="ancora">${b(x.aberto || x.apelido ? 'fechar' : 'abrir', `<span title="${nome}">${nome}</span>${SETA}`, 'eu', `aria-expanded="${!!balao}"`)}${balao}</div>`;
          return sala(a, `${copiar('cel')}${transmitir(a)}${eu}`, marca(), '', !!balao);
        },
      },
      {
        id: 'B', cls: 'S S1 NV NV2', nome: 'Tudo à vista', cores,
        premissa: 'Nada de menu. O seu apelido fica ao lado da logo e um clique nele já troca. No seu aparelho aparece o botão Dono, ao lado do Copiar link, e ele leva direto.',
        tela(e, a, n) {
          const x = estado('B', e), nome = NOMES[n] ?? NOMES.ryan;
          const eu = x.apelido ? campo(nome) : b('apelido', `<span title="${nome}">${nome}</span>${LAPIS}`, 'eu', 'aria-label="Trocar apelido"');
          const esq = `<div class="esq">${marca()}${eu}</div>`;
          return sala(a, `${x.dono ? b('ir', 'Dono') : ''}${copiar(a)}${transmitir(a)}`, esq, '', x.apelido);
        },
      },
      {
        id: 'C', cls: 'S S1 NV NV3', nome: 'Bastidores', cores,
        premissa: 'A logo é o botão. Ela abre a tela cheia de bastidores, com os cinco apagados e as opções em nomes grandes, como créditos. A sala em si fica só com Copiar link e Transmitir.',
        tela(e, a, n) {
          const x = estado('C', e), nome = NOMES[n] ?? NOMES.ryan;
          const logo = b('abrir', `${marca()}${SETA}`, 'logo', 'aria-label="Abrir o menu"');
          const itens = x.apelido ? campo(nome)
            : `<ul><li>${b('apelido', `<strong title="${nome}">${nome}</strong><small>Trocar apelido</small>`, 'linha')}</li>${x.dono ? `<li>${b('ir', '<strong>Área do dono</strong><small>Quem está na sala, histórico e segurança</small>', 'linha')}</li>` : ''}</ul>`;
          const cortina = x.aberto || x.apelido ? `<div class="bastidores"><i class="figs"></i><div class="dentro">${itens}${b('fechar', 'Voltar à sala')}</div></div>` : '';
          return sala(a, `${copiar(a)}${transmitir(a)}`, logo, cortina);
        },
      },
    ],
    clique(ev) {
      const alvo = ev.target.closest('.NV [data-nav]');
      if (!alvo) return false;
      const tela = alvo.closest('.NV'), v = tela.classList.contains('NV1') ? 'A' : tela.classList.contains('NV2') ? 'B' : 'C';
      const a = alvo.dataset.nav;
      if (a === 'ir') return false;
      mexido[v] = a === 'abrir' ? 'aberto' : a === 'apelido' ? 'apelido' : 'fechado';
      return true;
    },
    ajusta(e) { window.R3.ajusta(e); },
    zera() { for (const k of Object.keys(mexido)) delete mexido[k]; },
  };
}
