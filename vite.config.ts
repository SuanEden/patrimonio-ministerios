import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages publica em /patrimonio-ministerios/
export default defineConfig({
  base: process.env.VITE_BASE ?? '/patrimonio-ministerios/',
  plugins: [react()],
})
