import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  build: {
    cssMinify: 'esbuild',
  },
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 4174,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4020',
        changeOrigin: true,
      },
    },
  },
})
