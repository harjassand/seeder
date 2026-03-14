import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  build: {
    cssMinify: 'esbuild',
  },
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4010',
        changeOrigin: true,
      },
      '/control-api': {
        target: 'http://127.0.0.1:4020',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/control-api/, '/api'),
      },
      '/webhooks': {
        target: 'http://127.0.0.1:4010',
        changeOrigin: true,
      },
    },
  },
})
