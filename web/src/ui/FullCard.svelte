<script lang="ts">
  import { rank, RANKS, suitIndex, type CardId } from '../game/cards'
  import Card from './Card.svelte'
  import { courtOf } from './courts'
  import Pip from './Pip.svelte'
  import { SUITS } from './suits'
  import Wink from './Wink.svelte'

  /** Un dieci o una figura disegnati per intero, come nel mazzo vero: due metà uguali, una capovolta. */
  let { card, winks = false }: { card: CardId; winks?: boolean } = $props()

  /** I cinque semi della metà alta del dieci: da sinistra e dall'alto, in centesimi di larghezza. */
  const TEN = [[37, 21], [63, 21], [50, 35], [37, 51], [63, 51]] as const

  const suit = $derived(SUITS[suitIndex(card)]!)
  const court = $derived(courtOf(card))
</script>

<Card>
  {#each ['alto', 'basso'] as half (half)}
    <div class={half}>
      {#if court}
        <img src={court} alt="" decoding="sync" draggable="false" />
        {#if winks && half === 'alto'}<Wink />{/if}
      {:else}
        {#each TEN as [x, y] (`${x}-${y}`)}<span class="seme" style:left="{x}cqw" style:top="{y}cqw"><Pip {suit} /></span>{/each}
      {/if}
      <span class="indice" style:color={suit.color}>{RANKS[rank(card)]}<Pip {suit} /></span>
    </div>
  {/each}
</Card>

<style>
  div { position: absolute; inset: 0 0 50%; }
  .basso { rotate: 180deg; transform-origin: 50% 100%; }
  /* Mezzo pixel in più: tra le due metà non deve restare una riga chiara. */
  img { position: absolute; left: 9cqw; bottom: -0.5px; width: 82cqw; }
  .indice { position: absolute; top: 5cqw; left: 2.5cqw; display: grid; justify-items: center; gap: 1cqw; min-width: 17cqw; font: 700 22cqw/0.85 var(--indice); letter-spacing: -0.06em; }
  .indice :global(svg) { font-size: 12.5cqw; }
  .seme { position: absolute; translate: -50% -50%; font-size: 20cqw; }
</style>
