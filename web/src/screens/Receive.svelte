<script lang="ts">
  import { app, go } from '../store.svelte'
  import { currentState, standings } from '../game/scala40'
  import { fromCode, merge, sameContent } from '../game/share'
  import type { Match } from '../game/types'
  import Crown from '../ui/Crown.svelte'
  import { inIPhoneBrowser } from '../ui/device'
  import { plural } from '../ui/format'

  let { code }: { code: string } = $props()

  const day = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const short = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
  const opening = $derived(fromCode(code))
</script>

<header>
  <button class="discreto" onclick={() => go('/')}>Inizio</button>
  <h1>{#await opening}Un momento{:then matches}{matches.length > 1 ? 'Partite ricevute' : 'Partita ricevuta'}{:catch}Link non valido{/await}</h1>
</header>

<main>
  {#await opening then matches}
    {#if matches.length > 1}
      {const news = $derived(merge(app.saved.matches, matches))}
      {const days = $derived(matches.map((m) => m.createdAt))}
      {const useful = $derived(news.added + news.updated)}
      <p>
        {plural(matches.length, 'partita', 'partite')}: {short.formatRange(Math.min(...days), Math.max(...days))}.
        {#if useful && useful < matches.length}Alcune ce le hai già: restano come sono.{/if}
      </p>
      {#if useful}
        <button class="principale" onclick={() => { app.receiveAll(matches); go('/statistiche', true) }}>
          {news.added ? `Aggiungi ${plural(news.added, 'partita', 'partite')}` : `Completa ${plural(news.updated, 'partita', 'partite')}`}
        </button>
      {:else}
        <p>Ce le hai già tutte.</p>
        <button class="principale" onclick={() => go('/statistiche', true)}>Guarda le statistiche</button>
      {/if}
    {:else}
      {@render single(matches[0]!)}
    {/if}
    {#if inIPhoneBrowser}
      <p class="aiuto">Hai l'app sulla schermata Home? Copia il messaggio e incollalo lì, in “Condividi e ricevi”: questa pagina e l'app non si vedono tra loro.</p>
    {/if}
  {:catch}
    <p>Questo link è rovinato o incompleto. Fattelo mandare di nuovo.</p>
  {/await}
</main>

{#snippet single(match: Match)}
  {const end = $derived(currentState(match))}
  {const mine = $derived(app.match(match.id))}
  {const same = $derived(mine !== undefined && sameContent(mine, match))}
  <p>
    {day.format(match.createdAt)}, {plural(end.handsPlayed, 'mano', 'mani')}{end.winner === null ? ', non ancora finita' : ''}.
  </p>
  <ol>
    {#each standings(match, end) as id (id)}
      <li>
        <span class="nome">{match.players.find((p) => p.id === id)!.name}{#if id === end.winner}<Crown />{/if}</span>
        <span class="punti">{end.totals[id]}</span>
      </li>
    {/each}
  </ol>
  {#if same}
    <p>Ce l'hai già tra le tue partite.</p>
    <button class="principale" onclick={() => go(`/partita/${match.id}`, true)}>Apri la partita</button>
  {:else}
    {#if mine}<p>Ce l'hai già, ma con punti o mani diverse.</p>{/if}
    <button class="principale" onclick={() => { app.receive(match); go(`/partita/${match.id}`, true) }}>
      {mine ? 'Sostituisci la mia con questa' : 'Aggiungi alle mie partite'}
    </button>
  {/if}
{/snippet}

<style>
  header { padding: calc(0.75rem + env(safe-area-inset-top)) var(--bordo) 0; }
  header .discreto { margin-left: -0.5rem; }
  h1 { font-size: 2.25rem; letter-spacing: -0.01em; }
  main { display: grid; gap: 1rem; padding: 0.5rem var(--bordo) calc(2rem + env(safe-area-inset-bottom)); }
  p { color: var(--su-panno-tenue); }
  li { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.6rem 0; font-size: 1.25rem; }
  li + li { border-top: 1px solid rgb(246 240 220 / 0.18); }
  .nome { display: flex; align-items: center; gap: 0.5rem; font-weight: 500; overflow-wrap: anywhere; }
  .punti { font: 650 1.5rem var(--indice); }
  .principale { margin-top: 0.5rem; }
</style>
