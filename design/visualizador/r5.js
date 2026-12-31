// Rodada 5: quando não dá para entrar (cheia, trancada, removido). Três organizações.
{
  const TEXTO = {
    cheia: { t: 'Sala cheia', p: 'Já tem 10 pessoas. Assim que alguém sair, você entra sozinho.' },
    trancada: { t: 'Sala trancada', p: 'Ninguém novo entra agora. Quando destrancarem, você entra sozinho.' },
    removido: { t: 'Tiraram você da sala', p: 'Se foi sem querer, é só entrar de novo.', botao: 'Entrar de novo' },
  };
  const acao = (x, cls = 'forte') => (x.botao ? `<button type="button" class="bt ${cls}">${x.botao}</button>` : '');

  window.R5 = {
    id: 'r5', nome: 'Sala cheia',
    grupos: { e: ['Situação', [['cheia', 'Sala cheia'], ['trancada', 'Sala trancada'], ['removido', 'Removido']]] },
    variacoes: [
      {
        id: 'A', cls: 'F F1', nome: 'Telão', premissa: 'A mesma cena de quando ninguém está no ar, que você adorou: o aviso no telão vermelho e os cinco na primeira fila. Quem chega não precisa aprender outra tela.',
        cores: [['Sala apagada', '#0d0506'], ['Telão', '#c42a37'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']],
        tela(e) { const x = TEXTO[e]; return `<div class="topo">${marca()}</div><div class="telao"><h1>${x.t}</h1><p>${x.p}</p>${acao(x, 'claro')}</div><i class="figs plateia"></i>`; },
      },
      {
        id: 'B', cls: 'F F2', nome: 'Poltronas', premissa: 'As dez poltronas da sala aparecem de verdade. Na sala cheia, todas ocupadas e a sua do lado de fora, esperando. Trancada, um cadeado por cima. Mostra o motivo sem precisar ler.',
        cores: [['Sala apagada', '#0d0506'], ['Poltrona vaga', '#2a0d11'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']],
        tela(e) {
          const x = TEXTO[e];
          const poltronas = Array.from({ length: 10 }, (_, i) => `<i class="${e === 'cheia' || i < 6 ? 'cheia' : ''}"></i>`).join('');
          return `<div class="topo">${marca()}</div><div class="centro"><div class="fileiras ${e}" aria-hidden="true">${poltronas}${e === 'trancada' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2" fill="#0d0506"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>' : ''}</div><i class="sua" aria-hidden="true"></i><h1>${x.t}</h1><p>${x.p}</p>${acao(x)}</div>`;
        },
      },
      {
        id: 'C', cls: 'F F3', nome: 'Cortina', premissa: 'A cortina de veludo fechada toma a tela inteira, com o aviso na frente. Não tem o que ver, e a imagem diz isso. Os cinco espiam por baixo.',
        cores: [['Cortina', '#8f1622'], ['Dobra', '#4a0b12'], ['Veludo', '#f23a48'], ['Texto', '#fff4f1']],
        tela(e) { const x = TEXTO[e]; return `<div class="cortina"></div><div class="topo">${marca()}</div><div class="centro"><h1>${x.t}</h1><p>${x.p}</p>${acao(x, 'claro')}</div><i class="figs plateia"></i>`; },
      },
    ],
  };
}
