<script lang="ts">
  import type { CardId } from '../game/cards'
  import PlayingCard from './PlayingCard.svelte'

  /** Cosa batte cosa, dalla mano piu' forte. Semi: 0 picche, 1 cuori, 2 fiori, 3 quadri; asso 0, re 12. */
  const c = (suit: number, ...ranks: number[]): CardId[] => ranks.map((r) => suit * 13 + r)
  const HANDS: [name: string, cards: CardId[]][] = [
    ['Scala reale', c(1, 9, 10, 11, 12, 0)],
    ['Scala colore', c(0, 4, 5, 6, 7, 8)],
    ['Poker', [8, 21, 34, 47, 12]],
    ['Full', [12, 25, 38, 6, 19]],
    ['Colore', c(3, 0, 11, 8, 5, 2)],
    ['Scala', [5, 19, 33, 47, 9]],
    ['Tris', [6, 19, 32, 50, 2]],
    ['Doppia coppia', [10, 23, 3, 42, 26]],
    ['Coppia', [0, 13, 34, 45, 3]],
    ['Carta alta', [0, 24, 34, 44, 2]],
  ]
</script>

<h2>Cosa batte cosa</h2>
<p>Vince la mano migliore di cinque carte, scelte tra le tue due e le cinque in tavola.</p>
<ol>
  {#each HANDS as [name, cards] (name)}
    <li><span>{name}</span><span class="carte" aria-hidden="true">{#each cards as card (card)}<span class="carta"><PlayingCard {card} /></span>{/each}</span></li>
  {/each}
</ol>

<style>
  h2 { font-size: 1.6rem; }
  p { margin-top: 0.25rem; color: var(--inchiostro-tenue); }
  ol { margin-block: 0.75rem 0.5rem; }
  li { display: flex; align-items: center; justify-content: space-between; padding: 0.28rem 0; font-weight: 700; }
  li + li { border-top: 1px solid rgb(22 38 31 / 0.14); }
  .carte { display: flex; gap: 0.2rem; }
  .carta { width: 1.75rem; }
  .carta :global(.lato) { box-shadow: 0 0 0 1px rgb(0 0 0 / 0.22); }
</style>
