// Rodada 2: Entrada e senha. Três organizações dentro da identidade B.
{
  const ALERTA = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.500v5.500M12 16.500v.010"/></svg>';
  const ESTADOS = {
    prim: { senha: false },
    com: { senha: true },
    errada: { senha: true, erro: 'Senha errada. Peça a atual no Discord.', volta: true },
    demais: { senha: true, erro: 'Muitas tentativas. Espere 1 minuto.', travado: true, volta: true },
    mudou: { senha: true, mudou: true, volta: true },
  };
  const NOMES = { vazio: '', jon: 'LEOAAAAAAAAAAAO', nina: 'xX_NinaGamer_Xx', w: 'W'.repeat(20), jo: 'Jô', emoji: '🎮🔥 Téo 🌽' };
  const dados = (e, n) => { const d = ESTADOS[e]; return { ...d, nome: NOMES[n] || (d.volta ? NOMES.jon : '') }; };
  const attr = (s) => s.replace(/"/g, '&quot;');
  const nome = (d, cls = '') => `<label class="campo ${cls}"><span>Seu apelido</span><input class="apelido" value="${attr(d.nome)}" title="${attr(d.nome)}" placeholder="Digite aqui" maxlength="40" autocomplete="off" spellcheck="false"></label>`;
  const senha = (d) => (d.senha ? `<label class="campo"><span>${d.mudou ? 'Senha nova' : 'Senha da sala'}</span><input type="password" ${d.erro && !d.travado ? 'aria-invalid="true" value="gorosei"' : ''} ${d.travado ? 'disabled' : ''}></label>` : '');
  const erro = (d) => (d.erro ? `<p class="erro" role="alert">${ALERTA}<span>${d.erro}</span></p>` : '');
  const entrar = (d) => `<button type="button" class="bt forte entrar" ${d.travado ? 'disabled' : ''}>${d.travado ? 'Espere 0:47' : 'Entrar'}</button>`;
  const como = (d) => `<div class="como"><span>Você entra como</span><div><strong title="${attr(d.nome)}">${d.nome}</strong><button type="button" class="trocar">Trocar</button></div></div>`;

  window.R2 = {
    id: 'r2', nome: 'Entrada e senha',
    grupos: {
      e: ['Situação', [['prim', 'Primeira vez'], ['com', 'Com senha'], ['errada', 'Senha errada'], ['demais', 'Tentativas demais'], ['mudou', 'Senha mudou']]],
      n: ['Apelido', [['vazio', 'Padrão'], ['jon', 'LEOAAAAAAAAAAAO'], ['nina', 'xX_NinaGamer_Xx'], ['w', '20 letras W'], ['jo', '2 letras'], ['emoji', 'Emoji']]],
    },
    variacoes: [
      {
        id: 'A', cls: 'E E1', nome: 'Cartaz (escolhida)', premissa: 'O seu apelido é o título do filme: você digita nele, gigante, no mesmo canto e do mesmo tamanho em que os amigos vão ver você na sala. Sem caixa nenhuma. Quando a senha muda, o nome já está lá e só falta a senha.',
        cores: [['Sala apagada', '#0d0506'], ['Poltrona', '#2a0d11'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']],
        tela(e, a, n) {
          const d = dados(e, n);
          return `<i class="figs arte"></i><div class="topo">${marca()}</div><form class="ficha">${d.mudou ? `<h2>A senha mudou</h2>${como(d)}` : nome(d, 'titulo')}${erro(d)}<div class="fila">${senha(d)}${entrar(d)}</div></form>`;
        },
      },
      {
        id: 'B', cls: 'E E2', nome: 'No telão', premissa: 'A entrada acontece na própria tela do cinema: o telão vermelho aceso, com os cinco na primeira fila. Tudo no meio, uma coisa embaixo da outra. É o mesmo cenário de quando ninguém está no ar.',
        cores: [['Sala apagada', '#0d0506'], ['Telão', '#c42a37'], ['Fundo do campo', '#0d0506'], ['Texto', '#fff4f1']],
        tela(e, a, n) {
          const d = dados(e, n);
          return `<div class="topo">${marca()}</div><div class="telao"><form class="ficha"><h1>${d.mudou ? 'A senha mudou' : 'Quem chegou?'}</h1>${d.mudou ? como(d) : nome(d)}${senha(d)}${erro(d)}${entrar(d)}</form></div><i class="figs plateia"></i>`;
        },
      },
      {
        id: 'C', cls: 'E E3', nome: 'Bilheteria', premissa: 'A tela se divide: de um lado a sala de cinema com o nome do site no telão, do outro um balcão com os campos. No celular, o telão vai para cima e o balcão para baixo, perto do dedão.',
        cores: [['Sala apagada', '#0d0506'], ['Balcão', '#2a0d11'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']],
        tela(e, a, n) {
          const d = dados(e, n);
          return `<div class="cena"><div class="pano"><b>goroseitv</b></div><i class="figs plateia"></i></div><form class="ficha"><h2>${d.mudou ? 'A senha mudou' : 'Entrar'}</h2><div class="campos">${d.mudou ? como(d) : nome(d)}${senha(d)}${erro(d)}</div>${entrar(d)}</form>`;
        },
      },
    ],
    // O apelido grande encolhe até caber, no mínimo 28 px; o resto vira reticências.
    ajusta() {
      document.querySelectorAll('.E1 .titulo input, .E .como strong').forEach((n) => {
        n.style.fontSize = '';
        for (let px = parseFloat(getComputedStyle(n).fontSize); px > 28 && n.scrollWidth > n.clientWidth; px -= 2) n.style.fontSize = `${px - 2}px`;
      });
    },
  };
}
