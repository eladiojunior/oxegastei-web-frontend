import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const { version: appVersion } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  server: {
    proxy: {
      '/api': { target: 'http://localhost:8080', changeOrigin: true },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['oxegastei-icon.svg'],
      manifest: {
        name: 'Oxe, Gastei!',
        short_name: 'Oxe, Gastei!',
        description: 'Seu controle financeiro pessoal, simples e organizado.',
        theme_color: '#f5f7f6',
        background_color: '#f5f7f6',
        display: 'standalone',
        id: '/',
        start_url: '/app',
        icons: [{ src: '/oxegastei-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
      workbox: { navigateFallbackDenylist: [/^\/api\//] },
    }),
  ],
})
