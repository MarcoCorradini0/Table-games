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
})

mount(App, { target: document.getElementById('app')! })
