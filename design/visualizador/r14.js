// Dono: Histórico e Segurança, dentro da organização escolhida em Agora (abas em cima).
{
  const b = (cls, texto) => `<button type="button" class="bt ${cls}">${texto}</button>`;
  const cores = [['Sala apagada', '#0d0506'], ['Poltrona', '#2a0d11'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']];
  const moldura = (aba, dentro, fora = '') => `<div class="topo">${marca()}<nav class="abas">${['Agora', 'Histórico', 'Segurança'].map((t) => `<button type="button" ${t === aba ? 'aria-current="page"' : ''}>${t}</button>`).join('')}</nav></div><main>${b('', 'Voltar à sala')}${dentro}</main>${fora}`;
  const JON = 'LEOAAAAAAAAAAAO';
  // [hora, tipo, quem, detalhe]
  const DIAS = [
    ['Hoje', [['20:49', 'tx', 'Kaio', 'No ar por 8 min, 1 pessoa assistindo'], ['20:15', 'tx', JON, 'No ar por 42 min, até 3 assistindo'], ['20:10', 'entrou', 'xX_NinaGamer_Xx', 'Entrou na sala']]],
    ['Ontem', [['21:02', 'tx', 'xX_NinaGamer_Xx', 'No ar por 2 h 36, até 4 assistindo'], ['21:10', 'entrou', 'Bia', 'Na sala até 23:40'], ['19:55', 'errada', '5 senhas erradas', 'Bloqueado por 1 minuto']]],
    ['28 de dezembro', [['18:20', 'dono', 'Você trocou a senha', '6 pessoas derrubadas']]],
  ];
  const NOTA = '<p class="nota">Guarda 30 dias. Não guarda IP, imagem nem som.</p>';
  const apagar = b('', 'Apagar histórico');
  const vazio = `<div class="vazio"><h3>Nada ainda</h3><p>Entradas e transmissões aparecem aqui.</p></div>`;
  const nome = (n) => `<strong title="${n}">${n}</strong>`;
  const variacao = (id, cls, nomeV, premissa, tela) => ({ id, cls: `D DA1 ${cls}`, nome: nomeV, premissa, cores, tela });

  window.R14 = {
    id: 'r14', nome: 'Dono: Histórico',
    grupos: { e: ['Situação', [['cheio', 'Com histórico'], ['vazio', 'Vazio']]] },
    variacoes: [
      variacao('A', 'HI1', 'Créditos', 'A mesma lista da tela Agora, separada por dia: nome grande, o que fez embaixo e a hora no fim da linha.', (e) => moldura('Histórico', e === 'vazio' ? vazio + NOTA : DIAS.map(([d, l]) => `<h2>${d}</h2><ul>${l.map(([h, t, q, x]) => `<li class="${t}"><div class="quem">${nome(q)}<small>${x}</small></div><time>${h}</time></li>`).join('')}</ul>`).join('') + NOTA + apagar)),
      variacao('B', 'HI2', 'Linha do tempo', 'A hora fica numa coluna à esquerda, ligada por um fio, e o olho desce pela noite. Senha errada e ação sua têm marca própria.', (e) => moldura('Histórico', e === 'vazio' ? vazio + NOTA : DIAS.map(([d, l]) => `<h2>${d}</h2><ol>${l.map(([h, t, q, x]) => `<li class="${t}"><time>${h}</time><div class="quem">${nome(q)}<small>${x}</small></div></li>`).join('')}</ol>`).join('') + NOTA + apagar)),
      variacao('C', 'HI3', 'Por assunto', 'Botões no topo separam o que aconteceu: tudo, transmissões, entradas, senhas erradas e suas ações. Cada linha é curta, para caber muita coisa.', (e) => moldura('Histórico', `<div class="filtros">${['Tudo', 'Transmissões', 'Entradas', 'Senhas erradas', 'Minhas ações'].map((t, i) => `<button type="button" aria-pressed="${!i}">${t}</button>`).join('')}</div>` + (e === 'vazio' ? vazio + NOTA : `<ul>${DIAS.flatMap(([d, l]) => l.map(([h, t, q, x]) => `<li class="${t}"><time>${d === '28 de dezembro' ? '28/12' : d} ${h}</time>${nome(q)}<small title="${x}">${x}</small></li>`)).join('')}</ul>` + NOTA + apagar))),
    ],
  };

  const CONF = {
    trocar: ['Trocar a senha?', 'As 5 pessoas da sala caem agora e só voltam com a senha nova.', 'Trocar e derrubar', 'senha'],
    emergencia: ['Derrubar tudo?', 'Todos caem, as transmissões param e ninguém entra até você destrancar.', 'Derrubar tudo', 'tudo'],
    remover: [`Remover ${JON}?`, 'A pessoa cai agora. Com a senha desligada, ela consegue voltar pelo link.', 'Remover', 'tudo'],
    apagar: ['Apagar o histórico?', 'Não dá para desfazer.', 'Apagar', 'historico'],
  };
  const estado = (e) => ({ ligada: e !== 'desligada', trancada: e === 'trancada', conf: CONF[e] });
  const formSenha = (x) => `<div class="senha"><input type="text" placeholder="Senha nova" aria-label="Senha nova" ${x.conf?.[3] === 'senha' ? 'value="gorosei2027"' : ''}>${b('forte', x.ligada ? 'Trocar' : 'Ligar')}${x.ligada ? b('', 'Desligar') : ''}</div>`;
  const linha = (t, s, botao = '', id = '') => `<li data-id="${id}"><div class="quem"><strong>${t}</strong><small>${s}</small></div>${botao}</li>`;
  const salaL = (x) => linha(x.trancada ? 'Trancada' : 'Aberta', x.trancada ? 'Quem está dentro continua. Ninguém novo entra.' : 'Trancar impede entrada nova, mesmo com a senha certa.', b('', x.trancada ? 'Destrancar' : 'Trancar sala'), 'sala');
  const tudoL = linha('Emergência', 'Derruba todos, encerra as transmissões e tranca.', b('', 'Derrubar tudo'), 'tudo');
  const aparelhos = `<h2>Meus aparelhos</h2><ul>${linha('PC, Windows Hello', 'Este aparelho, usado agora')}${linha('Celular', 'Usado há 3 dias', b('', 'Remover'))}</ul>`;
  const historicoL = `<h2>Histórico</h2><ul>${linha('30 dias guardados', 'Entradas, transmissões e senhas erradas.', b('', 'Apagar'), 'historico')}</ul>`;
  const botoesConf = (c) => `<div class="fila">${b('forte', c[2])}${b('', 'Cancelar')}</div>`;

  window.R15 = {
    id: 'r15', nome: 'Dono: Segurança',
    grupos: { e: ['Situação', [['desligada', 'Senha desligada'], ['ligada', 'Senha ligada'], ['trancada', 'Sala trancada'], ['trocar', 'Confirmar troca'], ['emergencia', 'Confirmar derrubar tudo'], ['remover', 'Confirmar remoção'], ['apagar', 'Confirmar apagar']]] },
    variacoes: [
      variacao('A', 'SE1', 'Caixa no centro', 'A lista da tela Agora, com uma linha para cada proteção. Toda confirmação é uma caixa no meio, com a tela escurecida atrás.', (e) => { const x = estado(e); return moldura('Segurança', `<h2>Senha da sala: ${x.ligada ? 'ligada' : 'desligada'}</h2>${formSenha(x)}<h2>Sala</h2><ul>${salaL(x)}${tudoL}</ul>${aparelhos}${historicoL}`, x.conf ? `<div class="veu"><div class="caixa" role="alertdialog"><h3>${x.conf[0]}</h3><p>${x.conf[1]}</p>${botoesConf(x.conf)}</div></div>` : ''); }),
      variacao('B', 'SE2', 'Confirma na linha', 'Nada abre por cima: a própria linha em que você clicou fica vermelha e pergunta. Você não perde de vista o que está fazendo.', (e) => { const x = estado(e), c = x.conf; const aqui = (id, html) => (c?.[3] === id ? `<li class="confirma"><div class="quem"><strong>${c[0]}</strong><small>${c[1]}</small></div>${botoesConf(c)}</li>` : html); return moldura('Segurança', `<h2>Senha da sala: ${x.ligada ? 'ligada' : 'desligada'}</h2>${formSenha(x)}<ul>${aqui('senha', '')}</ul><h2>Sala</h2><ul>${salaL(x)}${aqui('tudo', tudoL)}</ul>${aparelhos}<h2>Histórico</h2><ul>${aqui('historico', linha('30 dias guardados', 'Entradas, transmissões e senhas erradas.', b('', 'Apagar')))}</ul>`); }),
      variacao('C', 'SE3', 'Aviso de tela cheia', 'A senha ganha um bloco grande no topo e o resto vem em linhas. Confirmar toma a tela inteira, como a sala trancada, com os cinco apagados atrás: impossível clicar sem ler.', (e) => { const x = estado(e); return moldura('Segurança', `<section class="destaque"><h3>Senha ${x.ligada ? 'ligada' : 'desligada'}</h3><p>${x.ligada ? 'Só entra quem sabe a senha.' : 'Qualquer pessoa com o link entra.'}</p>${formSenha(x)}</section><ul>${salaL(x)}${tudoL}</ul>${aparelhos}${historicoL}`, x.conf ? `<div class="cheio" role="alertdialog"><i class="figs"></i><h3>${x.conf[0]}</h3><p>${x.conf[1]}</p>${botoesConf(x.conf)}</div>` : ''); }),
    ],
  };
}
