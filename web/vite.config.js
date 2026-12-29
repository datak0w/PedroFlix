import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const target = process.env.TORRENTER_SERVER || 'http://localhost:8090'

export default defineConfig({
  root,
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': { target, changeOrigin: true, ws: true },
      '/socket.io': { target, ws: true, changeOrigin: true },
      '/stream': { target, changeOrigin: true },
      '/hls': { target, changeOrigin: true },
      '/player': { target, changeOrigin: true }
    }
  },
  build: {
    outDir: path.join(root, 'dist'),
    emptyOutDir: true
  }
})
