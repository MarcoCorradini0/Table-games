import { svelte } from '@sveltejs/vite-plugin-svelte'
import type { Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

/** Solo nella versione pubblicata: la pagina può caricare soltanto file nostri. */
const csp: Plugin = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta',
    injectTo: 'head-prepend',
    attrs: {
      'http-equiv': 'Content-Security-Policy',
      content: [
        "default-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
      ].join('; '),
    },
  }],
}

export default defineConfig({
  // Percorsi relativi: funziona sia alla radice di un sito sia in una sottocartella (GitHub Pages).
  base: './',
  plugins: [
    svelte(),
    csp,
    VitePWA({
      // La versione nuova si scarica da sola; main.ts la attiva solo quando non si sta segnando.
      registerType: 'prompt',
      injectRegister: false,
      // Le icone le scarica il telefono quando installa l'app: tenerle anche qui la appesantirebbe e basta.
      includeManifestIcons: false,
      workbox: { globPatterns: ['**/*.{js,css,html,svg,webp,woff2}'] },
      manifest: {
        id: './',
        name: 'Scaletta',
        short_name: 'Scaletta',
        description: 'Il segnapunti di famiglia per Scala 40, con solitario e poker per quando si è da soli.',
        lang: 'it',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0e4430',
        theme_color: '#0e4430',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  // In Docker su Windows le modifiche si vedono solo controllando a intervalli.
  server: { watch: { usePolling: true, interval: 300 } },
  test: { include: ['src/**/*.test.ts'] },
})
