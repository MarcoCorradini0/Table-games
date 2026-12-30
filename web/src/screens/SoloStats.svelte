<script lang="ts">
  import { go } from '../store.svelte'
  import type { Draw } from '../game/klondike'
  import { loadPoker, loadSolitaire } from '../storage'
  import Numbers from '../ui/Numbers.svelte'
  import { handRows, solitaireRows, tournamentRows, type Row } from '../ui/numbers'

  /** I numeri dei giochi da soli: stanno sul telefono, come le partite. */
  let { game }: { game: 'solitario' | 'poker' } = $props()

  const DRAWS: [Draw, string][] = [[1, 'Pescando una carta'], [3, 'Pescando tre carte']]

  const groups = $derived.by((): { title: string; rows: Row[] }[] => {
    if (game === 'solitario') {
      const { tallies } = loadSolitaire()
      return DRAWS.filter(([draw]) => tallies[draw].played).map(([draw, title]) => ({ title, rows: solitaireRows(tallies[draw]) }))
    }
    const { tally } = loadPoker()
    return [
      ...(tally.hands ? [{ title: 'Mani', rows: handRows(tally) }] : []),
      ...(tally.played ? [{ title: 'Tornei', rows: tournamentRows(tally) }] : []),
    ]
  })
</script>

{#each groups as { title, rows } (title)}
  <section>
    <h2>{title}</h2>
    <div class="vetro"><Numbers {rows} /></div>
  </section>
{:else}
  <p>{game === 'poker' ? 'Qui arrivano mani vinte, tornei e la tua mano migliore, dalla prima mano giocata.' : 'Qui arrivano vittorie, serie e tempo migliore, dalla prima partita.'}</p>
  <button class="principale" onclick={() => go(`/${game}`)}>{game === 'poker' ? 'Gioca a poker' : 'Gioca a solitario'}</button>
{/each}

<style>
  h2 { font-size: 1.35rem; }
  p { font-size: 1.25rem; }
  .vetro { margin-top: 0.6rem; padding: 0.2rem 1rem; }
  .vetro > :global(dl) { margin: 0; }
  .vetro > :global(dl > div) { padding-block: 0.65rem; }
</style>
