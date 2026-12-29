import '@fontsource-variable/rokkitt/wght.css'
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import './app.css'
import { mount } from 'svelte'
import { registerSW } from 'virtual:pwa-register'
import App from './App.svelte'
import { app } from './store.svelte'

const update = registerSW({
  onNeedRefresh: () => { app.applyUpdate = () => void update(true) },
  // Un'app installata puo' restare aperta per giorni: ogni volta che si torna li' cerca la versione nuova.
  onRegisteredSW: (_, registration) => {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration?.update().catch(() => { /* senza rete: la prossima volta */ })
    })
  },
})

mount(App, { target: document.getElementById('app')! })
