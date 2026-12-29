<script lang="ts">
  import { rank, RANKS, suitIndex, type CardId } from '../game/cards'
  import Card from './Card.svelte'
  import { courtOf } from './courts'
  import Pip from './Pip.svelte'
  import { spotsOf } from './pips'
  import { SUITS } from './suits'

  /** Una delle 52 carte: indice grande in alto, che si legge anche quando è mezza coperta, e sotto i semi o la figura. */
  let { card, faceDown = false }: { card: CardId; faceDown?: boolean } = $props()

  const suit = $derived(SUITS[suitIndex(card)]!)
  const court = $derived(courtOf(card))
</script>

<Card {faceDown}>
  {#if court}
    <img src={court} alt="" decoding="sync" draggable="false" />
  {:else}
    <svg viewBox="0 0 100 140" aria-hidden="true" fill={suit.color}>
      {#each spotsOf(card) as { x, y, size, flipped } (`${x} ${y}`)}
        <path d={suit.path} transform="translate({x} {y}) rotate({flipped ? 180 : 0}) scale({size / 24}) translate(-12 -12)" />
      {/each}
    </svg>
  {/if}
  <span class="valore" style:color={suit.color}>{RANKS[rank(card)]}</span>
  <span class="angolo"><Pip {suit} /></span>
</Card>

<style>
  .valore { position: absolute; top: 5cqw; left: 9cqw; font: 700 40cqw/0.85 var(--indice); letter-spacing: -0.06em; }
  .angolo { position: absolute; top: 8cqw; right: 8cqw; font-size: 25cqw; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  /* Dal cappello alla vita, a filo dei bordi: così la faccia si riconosce anche in una carta piccola. */
  img { position: absolute; left: 0; bottom: 0; width: 100%; height: 98cqw; object-fit: cover; object-position: 65% 0; }
</style>
