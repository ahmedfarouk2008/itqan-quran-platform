import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';
import { prerenderLanding } from './build-plugins/prerenderLanding';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    prerenderLanding(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'favicon.svg', 'favicon-96x96.png', 'apple-touch-icon.png'],
      workbox: {
        // index.html is the prerendered home page; every other route starts from the empty shell
        navigateFallback: '/app.html',
        // Let real files and the API reach the server instead of the cached app shell
        navigateFallbackDenylist: [/^\/api\//, /\.[a-z0-9]+$/i],
      },
      manifest: {
        name: 'إتقان - منصة تعليم القرآن الكريم',
        short_name: 'إتقان',
        description: 'منصة متكاملة لتعليم القرآن الكريم ومتابعته',
        theme_color: '#047857',
        background_color: '#ffffff',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        orientation: 'portrait',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@components': path.resolve(__dirname, './src/components'),
      '@pages': path.resolve(__dirname, './src/pages'),
      '@contexts': path.resolve(__dirname, './src/contexts'),
      '@types': path.resolve(__dirname, './src/types'),
      '@styles': path.resolve(__dirname, './src/styles'),
    },
  },
  server: {
    port: 5173,
    open: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    chunkSizeWarningLimit: 550,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom')) return 'vendor';
            if (id.includes('firebase')) return 'firebase';
            return 'vendor-misc';
          }
          if (id.includes('/src/pages/Student/')) return 'student-pages';
          if (id.includes('/src/pages/Teacher/')) return 'teacher-pages';
          if (id.includes('/src/pages/Auth/')) return 'auth-pages';
        },
      },
    },
  },
});
