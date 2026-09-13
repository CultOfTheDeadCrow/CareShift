/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // D-04: the service worker swaps in a newly deployed build silently on
      // next open/foreground. No "new version available" modal — this also
      // forces Workbox clientsClaim + skipWaiting to true.
      registerType: 'autoUpdate',
      // src/platform/pwa.ts registers the worker itself through the React
      // useRegisterSW hook — injectRegister must be null so the plugin does
      // not also inject a second registration script.
      injectRegister: null,
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'CareShift',
        short_name: 'CareShift',
        description: 'Track Kinderkrankentage for both parents',
        theme_color: '#1F6FEB',
        background_color: '#F4F6F8',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        lang: 'en',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache everything Vite builds — the true-offline fallback.
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        navigateFallback: '/index.html',
        // The PWA-04 fix: navigation requests never read the stale precached
        // index.html while a network is reachable. The precache still holds
        // index.html as the true-offline fallback (ROADMAP Phase 4 note).
        // Do NOT add a runtimeCaching entry for the PocketBase REST API — API
        // responses are already cached by TanStack Query in IndexedDB, and a
        // second copy in the Cache Storage API would duplicate GDPR Art. 9
        // health data into another at-rest store for no benefit.
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'html-shell',
              networkTimeoutSeconds: 3,
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
