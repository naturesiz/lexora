/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

const build = process.env.GITHUB_SHA?.slice(0, 7)
const version = build ? pkg.version + ' · ' + build : pkg.version

// https://vite.dev/config/
export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  plugins: [
    react(),
    VitePWA({
      // "prompt": a new service worker waits until the user accepts the update.
      // User data lives in IndexedDB and is never touched by SW updates.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: './',
        name: 'LEXORA — Adaptive English',
        short_name: 'LEXORA',
        description: 'A personal, adaptive English learning system that works offline.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#F7F6F3',
        theme_color: '#F7F6F3',
        categories: ['education'],
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
    {
      name: 'lexora-worker-version',
      apply: 'build',
      // Keep the version and precache manifest in the same response during a rollout.
      closeBundle: {
        order: 'post',
        sequential: true,
        handler(error) {
          if (error) return
          const { root, build } = this.environment.config
          const worker = resolve(root, build.outDir, 'sw.js')
          writeFileSync(worker, readFileSync(worker, 'utf8') + `
self.addEventListener('message', e => {
  if (e.data === 'LEXORA_VERSION') e.ports[0]?.postMessage(${JSON.stringify(version)})
})
`)
        },
      },
    },
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
