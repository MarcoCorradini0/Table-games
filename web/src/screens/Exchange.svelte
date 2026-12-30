<script lang="ts">
  import { app, go } from '../store.svelte'
  import Back from '../ui/Back.svelte'
  import { plural } from '../ui/format'
  import ShareLink from '../ui/ShareLink.svelte'

  let link = $state('')
  let linkWrong = $state(false)

  const count = $derived(app.saved.matches.length)

  function openLink() {
    const code = link.match(/#\/ricevi\/([\w-]+)/)?.[1]
    linkWrong = !code
    if (code) go(`/ricevi/${code}`)
  }
</script>

<header>
  <Back />
  <h1>Condividi e ricevi</h1>
</header>

<main>
  <section class="vetro">
    <h2>Le partite di Scala 40 in un link</h2>
    {#if count}
      <p>Le partite stanno solo su questo telefono. Ogni tanto condividi il link e tienilo in una chat: se cambi telefono lo apri lì e le ritrovi tutte. Va bene anche per chi si è perso qualche serata.</p>
      <ShareLink primary matches={app.saved.matches} label="Condividi {plural(count, 'partita', 'partite')}" />
    {:else}
      <p>Quando avrai giocato, da qui potrai condividere tutte le tue partite con WhatsApp o un'altra app.</p>
    {/if}
  </section>

  <section class="vetro">
    <h2>Ricevi</h2>
    <p>Di solito basta toccare il link nel messaggio. Se non si apre nell'app, copialo e incollalo qui.</p>
    <form onsubmit={(e) => { e.preventDefault(); openLink() }}>
      <input class="campo" bind:value={link} oninput={() => (linkWrong = false)} aria-label="Link ricevuto" placeholder="Incolla il link" autocomplete="off" />
      <button class="scelta" disabled={!link.trim()}>Apri</button>
    </form>
    {#if linkWrong}<p class="esito" role="status">Qui dentro non c'è il link di una partita: copia tutto il messaggio.</p>{/if}
  </section>
</main>

<style>
  header { padding: calc(0.75rem + env(safe-area-inset-top)) var(--bordo) 0; }
  h1 { margin-top: 0.75rem; font-size: 2.25rem; letter-spacing: -0.01em; }
  h2 { font-size: 1.35rem; }
  main { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.1rem; padding: 1.25rem var(--bordo) calc(2rem + env(safe-area-inset-bottom)); }
  section { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.8rem; padding: 1.1rem 1rem; }
  p { color: var(--su-panno-tenue); }
  .esito { color: var(--su-panno); font-weight: 500; overflow-wrap: anywhere; }

  form { display: flex; gap: 0.5rem; }
  form input { flex: 1; }
  form button:disabled { opacity: 0.45; }
</style>
