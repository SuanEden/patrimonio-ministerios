import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import pkg from './package.json' with { type: 'json' }

// GitHub Pages publica em /patrimonio-ministerios/
export default defineConfig({
  base: process.env.VITE_BASE ?? '/patrimonio-ministerios/',
  plugins: [react(), {
    // Permite ao app aberto perceber que saiu uma versão nova.
    name: 'versao-publicada',
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: pkg.version }) }) },
  }],
  define: { __VERSAO__: JSON.stringify(pkg.version) },
})
