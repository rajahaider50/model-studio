import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' makes the build work on GitHub Pages (any repo name) and Cloudflare Pages.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: '0.0.0.0', port: 3000, allowedHosts: true },
  build: { chunkSizeWarningLimit: 1500 },
  test: { environment: 'node', include: ['src/test/**/*.test.ts'] },
})
