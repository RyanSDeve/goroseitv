module.exports = {
  forbidden: [
    {
      name: 'regras-puras',
      comment: 'Lógica de negócio não importa banco, rede nem interface.',
      severity: 'error',
      from: { path: '^src/regras/', pathNot: '\\.test\\.ts$' },
      to: { pathNot: '^src/regras/' },
    },
    { name: 'app-nao-importa-sala', severity: 'error', from: { path: '^src/app/' }, to: { path: '^src/sala/' } },
    { name: 'sala-nao-importa-app', severity: 'error', from: { path: '^src/sala/' }, to: { path: '^src/app/' } },
    { name: 'sem-ciclos', severity: 'error', from: {}, to: { circular: true } },
  ],
  options: { tsConfig: { fileName: 'tsconfig.json' }, tsPreCompilationDeps: true },
};
