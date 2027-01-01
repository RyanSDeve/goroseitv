import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const daqui = (caminho: string) => fileURLToPath(new URL(caminho, import.meta.url));

// A página dos quatro (só no demo) põe o site em quadros dele mesmo; o site de verdade não entra em quadro nenhum.
const quadrosNoDemo: Plugin = {
  name: 'quadros-no-demo',
  closeBundle() {
    const arquivo = daqui('dist/demo/_headers');
    writeFileSync(arquivo, readFileSync(arquivo, 'utf8').replace("frame-ancestors 'none'", "frame-ancestors 'self'"));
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
  },
}));
