// O tique do sinal de vida. Fica num Worker porque o Chrome segura os timers de aba escondida
// por até 1 min, e a pessoa cairia da sala.
setInterval(() => self.postMessage(null), 15_000);
