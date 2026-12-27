import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import pkg from './package.json' with { type: 'json' }

// GitHub Pages publica em /patrimonio-ministerios/
export default defineConfig({
  base: process.env.VITE_BASE ?? '/patrimonio-ministerios/',
  plugins: [react()],
  define: { __VERSAO__: JSON.stringify(pkg.version) },
})
