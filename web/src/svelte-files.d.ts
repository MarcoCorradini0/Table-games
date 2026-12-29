// Per gli editor che non leggono i file Svelte (IntelliJ senza plugin). `npm run check` li legge
// davvero e controlla anche le proprietà: questa riga vale solo quando il file non si riesce ad aprire.
declare module '*.svelte' {
  import type { Component } from 'svelte'
  const component: Component
  export default component
}
