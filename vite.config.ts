import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const daqui = (caminho: string) => fileURLToPath(new URL(caminho, import.meta.url));

// A página dos quatro (só no demo) põe o site em quadros dele mesmo; o site de verdade não entra em quadro nenhum.
// O demo também fala com o ajudante de prova, noutra porta (a mesma de `src/app/som/ajudante.ts`).
const quadrosNoDemo: Plugin = {
  name: 'quadros-no-demo',
  closeBundle() {
    // A página dos quatro nasce na pasta de onde vem; o endereço dela é /quatro.html.
    renameSync(daqui('dist/demo/demo/quatro.html'), daqui('dist/demo/quatro.html'));
    const arquivo = daqui('dist/demo/_headers');
    const cabecalhos = readFileSync(arquivo, 'utf8')
      .replace("frame-ancestors 'none'", "frame-ancestors 'self'")
      .replace('ws://127.0.0.1:47613', 'ws://127.0.0.1:47614');
    writeFileSync(arquivo, cabecalhos);
  },
};

export default defineConfig(({ mode }) => ({
  root: daqui('src/app'),
  publicDir: daqui('publico'),
  plugins: mode === 'demo' ? [quadrosNoDemo] : [],
  build: {
    outDir: daqui(mode === 'demo' ? 'dist/demo' : 'dist/site'),
    emptyOutDir: true,
    // Nada embutido como data: na folha de estilo: a política de conteúdo recusaria a letra.
    assetsInlineLimit: 0,
    rolldownOptions:
      mode === 'demo'
        ? { input: { index: daqui('src/app/index.html'), quatro: daqui('src/app/demo/quatro.html') } }
        : {},
  },
}));
