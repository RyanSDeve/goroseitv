// Página provisória: só prova que o site abre a sala e lê o banco. Sai no bloco 5.
const estado = document.getElementById('estado');
const falhou = () => {
  estado.textContent = 'Não consegui abrir a sala';
};

const ligacao = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws`);
ligacao.onerror = falhou;
ligacao.onopen = async () => {
  try {
    const { aberturas } = await (await fetch('/api/saude')).json();
    estado.textContent = `aberturas: ${aberturas}`;
  } catch {
    falhou();
  }
};
