// Protótipo: junta as telas escolhidas. Nada é enviado; tudo é fingido e fica neste navegador.
{
  const CHAVE = 'gorosei-proto';
  const NOVO = { nome: '', dono: false, senha: '', senhaOk: '', noAr: 1, sala: 'normal', rede: 'ok', visto: false, ajudante: false, historico: true, removidos: [] };
  let m = { ...NOVO };
  try { m = { ...m, ...JSON.parse(localStorage.getItem(CHAVE) ?? '{}') }; } catch {}
  const salva = () => { try { localStorage.setItem(CHAVE, JSON.stringify(m)); } catch {} };

  const $ = (s, em = document) => em.querySelector(s);
  const $$ = (s, em = document) => [...em.querySelectorAll(s)];
  const palco = $('#palco'), sobre = $('#sobre');
  let tela = m.nome ? 'sala' : 'entrada'; // onde a pessoa está
  let passo = '';   // dentro da tela: erro da senha, espera do ajudante, confirmação
  let balao = '';   // '', 'menu' ou 'nome'
  let semSom = false, espera;

  const celular = () => innerWidth < 700;
  const ap = () => (celular() ? 'cel' : 'pc');
  const esc = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const limpaNome = (t) => [...t.replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, '').trim()].slice(0, 20).join('');
  const toast = (t) => { $('#toast').textContent = t; clearTimeout(toast.t); toast.t = setTimeout(() => { $('#toast').textContent = ''; }, 1800); };
  const vai = (para, p = '') => { clearTimeout(espera); tela = para; passo = p; balao = ''; sobre.innerHTML = ''; window.R3.zera(); window.R11.zera(); pinta(); };

  const LAPIS = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/></svg>';
  const SETA = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  // O botão com o apelido, no canto, e o balão dele.
  const apelido = () => {
    const n = esc(m.nome);
    const dentro = balao === 'nome'
      ? `<div class="balao"><form class="troca" data-p="troca"><label><span>Seu apelido</span><input name="nome" value="${n}" maxlength="40" autocomplete="off"></label><button class="bt forte">Salvar</button></form></div>`
      : balao === 'menu' ? `<div class="balao"><button type="button" class="bt item" data-p="nome">${LAPIS}Trocar apelido</button>${m.dono ? '<button type="button" class="bt item" data-p="dono">Área do dono</button>' : ''}</div>` : '';
    return `<div class="ancora"><button type="button" class="bt eu" data-p="menu" aria-expanded="${!!balao}"><span title="${n}">${n}</span>${SETA}</button>${dentro}</div>`;
  };

  const situacaoSala = () => {
    if (m.rede === 'queda') return 'queda';
    if (m.rede === 'parada' || m.rede === 'falha' || m.rede === 'mudo') return m.rede;
    return m.noAr === 4 ? 'escolher' : m.noAr === 2 ? 'dois' : 'um';
  };
  const avisoNoAr = () => (semSom ? 'semsom' : m.rede === 'parada' ? 'minimizado' : m.rede === 'falha' ? 'fraco' : m.noAr ? 'pequena' : 'so');

  // Devolve [classes da tela, desenho].
  const desenho = () => {
    const a = ap();
    const v = (R, i = 0) => R.variacoes[i];
    const d = (R, i, ...x) => [v(R, i).cls, v(R, i).tela(...x)];
    if (tela === 'entrada') return d(window.R2, 0, passo || (m.senha ? 'com' : 'prim'), a, 'vazio');
    if (tela === 'sala') return m.noAr ? d(window.R3, 0, situacaoSala(), a, 'vazio') : d(window.R4, 1, m.rede === 'queda' ? 'queda' : 'sozinho', a);
    if (tela === 'antes') return d(window.R9, 0);
    if (tela === 'som') return d(window.R10, 0, passo || 'oferta');
    if (tela === 'noar') return d(window.R11, 0, avisoNoAr());
    if (tela === 'cheia') return d(window.R6, 0);
    if (tela === 'trancada') return d(window.R7, 0);
    if (tela === 'removido') return d(window.R8, 2);
    if (tela === 'dono-entrar') return d(window.R12, 0, passo || (m.dono ? 'entrar' : 'primeira'));
    if (tela === 'agora') return d(window.R13, 0, m.sala === 'trancada' ? 'trancada' : 'normal');
    if (tela === 'historico') return d(window.R14, 0, m.historico ? 'cheio' : 'vazio');
    return d(window.R15, 0, m.senha ? 'ligada' : 'desligada');
  };

  const CONFIRMA = {
    trocar: () => ['Trocar a senha?', 'As pessoas da sala caem agora e só voltam com a senha nova.', 'Trocar e derrubar'],
    tudo: () => ['Derrubar tudo?', 'Todos caem, as transmissões param e ninguém entra até você destrancar.', 'Derrubar tudo'],
    remover: (q) => [`Remover ${q}?`, m.senha ? 'A pessoa cai agora.' : 'A pessoa cai agora. Com a senha desligada, ela consegue voltar pelo link.', 'Remover'],
    apagar: () => ['Apagar o histórico?', 'Não dá para desfazer.', 'Apagar'],
    aparelho: () => ['Remover o celular?', 'Ele deixa de entrar na área do dono.', 'Remover'],
  };
  let pede = null; // confirmação aberta: { tipo, quem, faz }
  const confirma = (tipo, faz, quem = '') => { pede = { tipo, quem, faz }; pinta(); };

  // Ajustes sobre o desenho pronto, para o que o protótipo muda de verdade.
  const completa = (t) => {
    if (tela === 'entrada') {
      const input = $('input.apelido', t);
      if (input) { input.value = m.nome; window.R2.ajusta(); }
      const quem = $('.como strong', t);
      if (quem) quem.textContent = m.nome;
    }
    if (tela === 'sala' || tela === 'noar') {
      t.classList.add('NV');
      let dir = $('.topo .dir', t);
      if (!dir) { dir = document.createElement('div'); dir.className = 'dir'; $('.topo', t)?.append(dir); }
      dir.insertAdjacentHTML('beforeend', apelido());
      if (balao) $('.topo', t).classList.remove('some');
    }
    if (tela === 'agora') {
      $$('li', t).forEach((li) => {
        const nome = $('strong', li).textContent;
        if (nome === 'Ryan (você)') $('strong', li).textContent = `${m.nome} (você)`;
        if (m.removidos.includes(nome)) li.remove();
      });
      $('h2', t).textContent = `Conectados agora (${$$('ul:first-of-type li', t).length})`;
    }
    if (tela === 'seguranca' && m.sala === 'trancada') {
      const li = $('li[data-id=sala]', t);
      $('strong', li).textContent = 'Trancada';
      $('small', li).textContent = 'Quem está dentro continua. Ninguém novo entra.';
      $('.bt', li).textContent = 'Destrancar';
    }
    if (pede) {
      const [titulo, texto, ok] = CONFIRMA[pede.tipo](pede.quem);
      t.insertAdjacentHTML('beforeend', `<div class="veu"><div class="caixa" role="alertdialog"><h3>${esc(titulo)}</h3><p>${texto}</p><div class="fila"><button type="button" class="bt forte" data-p="sim">${ok}</button><button type="button" class="bt" data-p="nao">Cancelar</button></div></div></div>`);
    }
  };

  function pinta() {
    const [cls, html] = desenho();
    palco.innerHTML = `<div class="m-tela ${cls} ${ap()}">${html}</div>`;
    const t = palco.firstElementChild;
    completa(t);
    if (tela === 'sala' && m.noAr) window.R3.ajusta(situacaoSala());
    if (tela === 'noar') window.R11.ajusta(avisoNoAr());
    if (balao === 'nome') $('.troca input', t)?.select();
    simular();
    salva();
    acorda();
  }

  // Os controles somem depois de 2,5 s parado; com o balão aberto, ficam.
  let quieto;
  function acorda() {
    clearTimeout(quieto);
    $$('.quieto').forEach((x) => x.classList.remove('quieto'));
    quieto = setTimeout(() => { if (!balao) $$('.m-tela.S').forEach((t) => { if ($('.video', t)) t.classList.add('quieto'); }); }, 2500);
  }
  for (const x of ['pointermove', 'pointerdown', 'keydown']) addEventListener(x, acorda);

  // Nomes inventados: no site, quem lista as janelas e dá o nome é o navegador.
  const JANELAS = ['League of Legends (TM) Client', 'Counter-Strike 2', 'Forza Horizon 5 - Direct3D 12 - Modo multijogador', 'Tela inteira'];
  const janelas = () => {
    sobre.innerHTML = `<div class="janelas"><strong>Aqui o navegador mostra a lista de janelas (não é parte do site)</strong><div>${JANELAS.map((n, i) => `<button type="button" data-p="janela" title="${n}">${jogo(GENTE[i])}<span>${n}</span></button>`).join('')}</div><button type="button" data-p="fecha">Cancelar</button></div>`;
  };
  const noAr = (som) => { semSom = !som; vai('noar'); };

  const entra = () => {
    const input = $('input.apelido', palco), nome = input ? limpaNome(input.value) : m.nome;
    if (!nome) { input.focus(); toast('Digite um apelido'); return; }
    m.nome = nome;
    const campo = $('input[type=password]', palco);
    if (m.senha && campo && campo.value !== m.senha) { passo = 'errada'; pinta(); return; }
    m.senhaOk = m.senha;
    vai(m.sala === 'normal' ? 'sala' : m.sala);
  };

  // Sem depender do envio de formulário, que uma página embutida pode bloquear.
  palco.addEventListener('submit', (ev) => ev.preventDefault());
  palco.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' || tela !== 'entrada' || !ev.target.matches('input')) return;
    ev.preventDefault();
    entra();
  });
  const salvaNome = () => { m.nome = limpaNome($('.troca input', palco).value) || m.nome; balao = ''; pinta(); };
  palco.addEventListener('input', () => { if (tela === 'entrada') window.R2.ajusta(); });

  palco.addEventListener('click', (ev) => {
    const alvo = ev.target.closest('button');
    if (!alvo) { if (balao && !ev.target.closest('.balao')) { balao = ''; pinta(); } return; }
    const p = alvo.dataset.p;
    // Apelido e balão
    if (p === 'menu') { balao = balao ? '' : 'menu'; return pinta(); }
    if (p === 'nome') { balao = 'nome'; return pinta(); }
    if (p === 'dono') return vai('dono-entrar');
    if (alvo.closest('.troca')) { ev.preventDefault(); return salvaNome(); }
    if (p === 'nao') { pede = null; return pinta(); }
    if (p === 'sim') { const { faz } = pede; pede = null; faz(); return; }

    const texto = alvo.textContent.trim(), rotulo = alvo.getAttribute('aria-label') ?? texto;
    if (rotulo === 'Copiar link' || alvo.matches('[data-copiar]') || rotulo === 'Chamar os amigos') return toast('Link copiado');
    if (texto === 'Voltar à sala') return vai('sala');

    if (tela === 'entrada') {
      if (alvo.matches('.entrar')) return entra();
      if (alvo.matches('.trocar')) { m.nome = ''; passo = ''; return pinta(); }
    }
    if (tela === 'sala') {
      if (rotulo === 'Transmitir') { if (m.visto) return janelas(); return vai('antes'); }
      if (alvo.dataset.a === 'denovo') { m.rede = 'ok'; return pinta(); }
      if (window.R3.clique(ev)) return pinta();
    }
    if (tela === 'antes') { if (texto === 'Escolher janela') { m.visto = true; salva(); return janelas(); } return vai('sala'); }
    if (tela === 'som') {
      if (texto === 'Transmitir sem som') return noAr(false);
      vai('som', 'espera');
      espera = setTimeout(() => { m.ajudante = true; noAr(true); }, 2500);
      return;
    }
    if (tela === 'noar') {
      if (alvo.dataset.a === 'parar') return vai('sala');
      if (window.R11.clique(ev)) { window.R11.ajusta(avisoNoAr()); const s = palco.firstElementChild; s.classList.add('NV'); completaNoAr(); return; }
    }
    if (tela === 'removido' && texto === 'Entrar de novo') return vai(m.senha ? 'entrada' : 'sala');

    if (tela === 'dono-entrar') {
      if (texto === 'Entrar') return vai('agora');
      if (texto === 'Cadastrar outro aparelho') { passo = 'primeira'; return pinta(); }
      if (texto === 'Cadastrar') { if (!$('input', palco).value) return toast('Digite qualquer código'); m.dono = true; return vai('agora'); }
    }
    if (alvo.closest('.abas')) return vai({ Agora: 'agora', Histórico: 'historico', Segurança: 'seguranca' }[texto]);
    const li = alvo.closest('li'), quem = li?.querySelector('strong')?.textContent;
    if (tela === 'agora') {
      if (texto === 'Remover') return confirma('remover', () => { m.removidos.push(quem); pinta(); }, quem);
      if (texto === 'Tirar o acesso') { m.removidos.push(quem); toast('Acesso tirado'); return pinta(); }
      if (texto === 'Encerrar transmissão') { li.classList.remove('no'); li.querySelector('small').textContent = 'Assistindo'; alvo.remove(); return toast('Transmissão encerrada'); }
    }
    if (tela === 'historico' && texto.startsWith('Apagar')) return confirma('apagar', () => { m.historico = false; pinta(); });
    if (tela === 'seguranca') {
      const nova = $('.senha input', palco)?.value.trim();
      if (texto === 'Ligar') { if (!nova) return toast('Digite a senha nova'); m.senha = nova; return pinta(); }
      if (texto === 'Trocar') { if (!nova) return toast('Digite a senha nova'); return confirma('trocar', () => { m.senha = nova; toast('Senha trocada'); pinta(); }); }
      if (texto === 'Desligar') { m.senha = ''; return pinta(); }
      if (texto === 'Trancar sala') { m.sala = 'trancada'; return pinta(); }
      if (texto === 'Destrancar') { m.sala = 'normal'; return pinta(); }
      if (texto === 'Derrubar tudo') return confirma('tudo', () => { m.sala = 'trancada'; m.noAr = 0; toast('Todos caíram'); pinta(); });
      if (texto === 'Apagar') return confirma('apagar', () => { m.historico = false; toast('Histórico apagado'); pinta(); });
      if (texto === 'Remover') return confirma('aparelho', () => { li.remove(); toast('Aparelho removido'); });
    }
  });

  // O clique do Você no ar troca só o estado dele: redesenha sem zerar.
  function completaNoAr() {
    const [cls, html] = desenho();
    palco.innerHTML = `<div class="m-tela ${cls} ${ap()}">${html}</div>`;
    completa(palco.firstElementChild);
    window.R11.ajusta(avisoNoAr());
    acorda();
  }

  sobre.addEventListener('click', (ev) => {
    const p = ev.target.closest('button')?.dataset.p;
    if (p === 'fecha') return vai('sala');
    if (p === 'janela') { if (m.ajudante) return noAr(true); return vai('som'); }
  });

  // Painel para chegar nas situações que, no site, dependem dos outros.
  const SIMULAR = [
    ['No ar', 'noAr', [[0, 'Ninguém'], [1, 'Um amigo'], [2, 'Dois'], [4, 'Quatro']]],
    ['Problema', 'rede', [['ok', 'Nenhum'], ['parada', 'Imagem parada'], ['falha', 'Não conectou / rede fraca'], ['mudo', 'Som bloqueado'], ['queda', 'Sem internet']]],
    ['Ao entrar', 'sala', [['normal', 'Sala livre'], ['cheia', 'Sala cheia'], ['trancada', 'Sala trancada']]],
  ];
  const ACOES = [['removido', 'Ser removido'], ['dono-entrar', 'Abrir o endereço /dono'], ['reinicia', 'Começar do zero']];
  function simular() {
    $('#simular > div').innerHTML = SIMULAR.map(([rot, k, l]) => `<b>${rot}</b>${l.map(([x, t]) => `<button type="button" data-k="${k}" data-x="${x}" aria-pressed="${m[k] === x}">${t}</button>`).join('')}`).join('')
      + `<b>Ir para</b>${ACOES.map(([x, t]) => `<button type="button" data-ir="${x}">${t}</button>`).join('')}`;
  }
  $('#simular').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const { k, x, ir } = b.dataset;
    $('#simular').open = false;
    if (ir === 'reinicia') { m = { ...NOVO, removidos: [] }; semSom = false; return vai('entrada'); }
    if (ir) return vai(ir);
    m[k] = k === 'noAr' ? +x : x;
    if (k === 'sala') return vai(m.sala !== 'normal' ? m.sala : m.nome ? 'sala' : 'entrada');
    vai(tela === 'noar' ? 'noar' : m.nome ? 'sala' : 'entrada');
  });

  let antes = ap();
  addEventListener('resize', () => { if (ap() !== antes) { antes = ap(); pinta(); } });
  if (location.hash === '#dono') tela = 'dono-entrar';
  pinta();
  document.fonts?.ready.then(pinta);
}
