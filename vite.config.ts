import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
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
        start_url: '/',
        icons: [{ src: '/oxegastei-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
      workbox: { navigateFallbackDenylist: [/^\/api\//] },
    }),
  ],
})
