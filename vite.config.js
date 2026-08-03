import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'QuickResQ — Emergency Response & Dispatch',
        short_name: 'QuickResQ',
        description:
          'QuickResQ connects you to the nearest fire, police, or ambulance service, tracks arrival live, and guides you through first aid while help is on the way.',
        theme_color: '#EF820F',
        background_color: '#FFFFFF',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        // Precache the app shell (HTML/CSS/JS) plus static assets
        // (icons, images, fonts) so QuickResQ opens instantly offline.
        // Added jpg/jpeg/webp/gif in case any current or future image
        // assets use those formats — png/svg alone won't catch them.
        globPatterns: [
          '**/*.{js,css,html,ico,png,jpg,jpeg,webp,gif,svg,json,woff,woff2}',
        ],
        // Raise the precache size limit — a few of the service/pharmacy
        // marker PNGs are ~2-2.4 MB, just over Workbox's 2 MB default.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, // 5 MB

        // Serve the cached app shell for any navigation request that isn't
        // in the precache (e.g. the user refreshes /pharmacy or /chat while
        // offline) instead of letting it fail as a network error.
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],

        // Make sure a new deploy takes over immediately instead of waiting
        // for all tabs to close, and drop old precache versions.
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,

        runtimeCaching: [
          {
            // Cache OpenStreetMap map tiles as the user views them, so
            // previously-viewed map areas (Home, Disaster Mode, delivery
            // tracking) still render offline. Tiles for areas the user
            // hasn't scrolled/zoomed into yet are NOT cached yet and still
            // require an active internet connection the first time.
            urlPattern: /^https:\/\/[abc]\.tile\.openstreetmap\.org\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'map-tiles-cache',
              expiration: {
                maxEntries: 500,
                maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      devOptions: {
        // Keep the service worker off during `npm run dev` so hot-reload
        // isn't affected by cached files — it only activates in the
        // production build (npm run build / npm run preview).
        enabled: false,
      },
    }),
  ],
})