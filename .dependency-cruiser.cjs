module.exports = {
  forbidden: [
    {
      name: 'regras-puras',
      comment: 'Lógica de negócio não importa banco, rede nem interface.',
      severity: 'error',
      from: { path: '^src/regras/', pathNot: '\\.test\\.ts$' },
      to: { pathNot: '^src/regras/' },
    },
    { name: 'sem-ciclos', severity: 'error', from: {}, to: { circular: true } },
  ],
  options: { tsConfig: { fileName: 'tsconfig.json' }, tsPreCompilationDeps: true },
};
