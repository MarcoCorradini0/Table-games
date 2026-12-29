<script lang="ts">
  import { app, go } from '../store.svelte'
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
  <button class="discreto" onclick={() => go('/')}>Inizio</button>
  <h1>Condividi e ricevi</h1>
</header>

<main>
  <section>
    <h2>Le partite di Scala 40 in un link</h2>
    {#if count}
      <p>Le partite stanno solo su questo telefono. Ogni tanto condividi il link e tienilo in una chat: se cambi telefono lo apri lì e le ritrovi tutte. Va bene anche per chi si è perso qualche serata.</p>
      <ShareLink primary matches={app.saved.matches} label="Condividi {plural(count, 'partita', 'partite')}" />
    {:else}
      <p>Quando avrai giocato, da qui potrai condividere tutte le tue partite con WhatsApp o un'altra app.</p>
    {/if}
  </section>

  <section>
    <h2>Ricevi</h2>
    <p>Di solito basta toccare il link nel messaggio. Se non si apre nell'app, copialo e incollalo qui.</p>
    <form onsubmit={(e) => { e.preventDefault(); openLink() }}>
      <input bind:value={link} oninput={() => (linkWrong = false)} aria-label="Link ricevuto" placeholder="Incolla il link" autocomplete="off" />
      <button disabled={!link.trim()}>Apri</button>
    </form>
    {#if linkWrong}<p class="esito" role="status">Qui dentro non c'è il link di una partita: copia tutto il messaggio.</p>{/if}
  </section>
</main>

<style>
  header { padding: calc(0.75rem + env(safe-area-inset-top)) var(--bordo) 0; }
  header .discreto { margin-left: -0.5rem; }
  h1 { font-size: 2.25rem; letter-spacing: -0.01em; }
  h2 { font-size: 1.35rem; }
  main { display: grid; gap: 2.5rem; padding: 1.5rem var(--bordo) calc(2rem + env(safe-area-inset-bottom)); }
  section { display: grid; gap: 0.8rem; }
  p { color: var(--su-panno-tenue); }
  .esito { color: var(--su-panno); font-weight: 500; overflow-wrap: anywhere; }

  form { display: flex; gap: 0.5rem; }
  form input {
    flex: 1;
    min-width: 0;
    min-height: 3.25rem;
    padding: 0 0.9rem;
    border: 2px solid rgb(246 240 220 / 0.45);
    border-radius: 0.75rem;
    background: rgb(8 48 31 / 0.5);
  }
  form input::placeholder { color: var(--su-panno-tenue); opacity: 1; }
  form button { padding: 0 1.1rem; border-radius: 0.75rem; background: var(--su-panno); color: var(--inchiostro); font-weight: 700; }
  form button:disabled { opacity: 0.45; }
</style>
