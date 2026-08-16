import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: { enabled: true },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024
      },
      manifest: {
        name: 'DisasterLens Command Center',
        short_name: 'DRISHTI',
        description: 'Multi-Source Disaster Intelligence System',
        theme_color: '#0F172A',
        background_color: '#0F172A',
        display: 'standalone',
        icons: [
          {
            src: 'https://cdn-icons-png.flaticon.com/512/5734/5734898.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ],
  server: {
    proxy: {
      '/rw-api': {
        target: 'https://api.reliefweb.int/v2',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/rw-api/, '')
      },
      '/api/reliefweb-disasters': {
        target: 'http://127.0.0.1:3005',
        changeOrigin: true
      },
      '/api/reliefweb-updates': {
        target: 'http://127.0.0.1:3005',
        changeOrigin: true
      },
      '/api/credentials': {
        target: 'http://127.0.0.1:3005',
        changeOrigin: true
      },
      '/api/auth': {
        target: 'http://127.0.0.1:3005',
        changeOrigin: true,
        // Required for SSE (Server-Sent Events) to work without buffering
        configure: (proxy) => {
          proxy.on('proxyRes', (proxyRes) => {
            if (proxyRes.headers['content-type']?.includes('text/event-stream')) {
              proxyRes.headers['cache-control'] = 'no-cache'
              proxyRes.headers['x-accel-buffering'] = 'no'
            }
          })
        }
      },
      '/api/ai-status': {
        target: 'http://127.0.0.1:3005',
        changeOrigin: true
      },
      '/api/target-location': {
        target: 'http://127.0.0.1:3005',
        changeOrigin: true
      },
      '/api/social-live': {
        target: 'http://127.0.0.1:3005',
        changeOrigin: true
      },
      '/api/global-ai-stream': {
        target: 'http://127.0.0.1:3005',
        changeOrigin: true,
        // Required for SSE (Server-Sent Events) to work without buffering
        configure: (proxy) => {
          proxy.on('proxyRes', (proxyRes) => {
            if (proxyRes.headers['content-type']?.includes('text/event-stream')) {
              proxyRes.headers['cache-control'] = 'no-cache'
              proxyRes.headers['x-accel-buffering'] = 'no'
            }
          })
        }
      },
      '/api/ai-pull': {
        target: 'http://127.0.0.1:3005',
        changeOrigin: true
      },
      '/api/predict': {
        target: 'http://127.0.0.1:3005',
        changeOrigin: true
      },
      '/gnews-rss': {
        target: 'https://news.google.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/gnews-rss/, '')
      },
      '/reddit-api': {
        target: 'https://www.reddit.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/reddit-api/, ''),
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => {
            proxyReq.setHeader('User-Agent', 'DisasterLens/1.0 (SIH Project by Student Team)');
          })
        }
      },
      '/gdacs-rss': {
        target: 'https://www.gdacs.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/gdacs-rss/, '')
      },
      '/bing-rss': {
        target: 'https://www.bing.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/bing-rss/, '')
      },
      '/yahoo-rss': {
        target: 'https://news.yahoo.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/yahoo-rss/, '')
      },
      '/rsshub': {
        target: 'https://rsshub.app',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/rsshub/, '')
      },
      '/social-feed': {
        target: 'https://t.me/s',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/social-feed/, '')
      },
      '/api/social-live': {
        target: 'http://127.0.0.1:3005',
        changeOrigin: true
      }
    }
  }
})
