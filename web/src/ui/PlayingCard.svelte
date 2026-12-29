<script lang="ts">
  import { rank, RANKS, suitIndex, type CardId } from '../game/cards'
  import Card from './Card.svelte'
  import Pip from './Pip.svelte'
  import { SUITS } from './suits'

  /** Una delle 52 carte. Le figure si riconoscono da lontano: hanno il riquadro pieno. */
  let { card, faceDown = false }: { card: CardId; faceDown?: boolean } = $props()

  const suit = $derived(SUITS[suitIndex(card)]!)
  const isCourt = $derived(rank(card) > 9)
</script>

<Card {faceDown}>
  <span class="valore" style:color={suit.color}>{RANKS[rank(card)]}</span>
  <span class="angolo"><Pip {suit} /></span>
  <span class={['centro', { figura: isCourt }]} style:--seme={suit.color}>
    <Pip suit={isCourt ? { ...suit, color: 'var(--carta)' } : suit} />
  </span>
</Card>

<style>
  .valore { position: absolute; top: 5cqw; left: 9cqw; font: 700 40cqw/0.85 var(--indice); letter-spacing: -0.06em; }
  .angolo { position: absolute; top: 8cqw; right: 8cqw; font-size: 25cqw; }
  .centro { position: absolute; inset: 48cqw 8cqw 8cqw; display: grid; place-items: center; font-size: 62cqw; }
  .figura { top: 56cqw; border-radius: 6cqw; background: var(--seme); font-size: 48cqw; }
</style>
