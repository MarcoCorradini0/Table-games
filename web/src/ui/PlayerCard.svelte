<script lang="ts">
  import { Tween, prefersReducedMotion } from 'svelte/motion'
  import { cubicOut } from 'svelte/easing'
  import { untrack } from 'svelte'
  import Card from './Card.svelte'
  import Pip from './Pip.svelte'
  import type { Suit } from './suits'

  interface Props { suit: Suit; total: number; limit: number; faceDown?: boolean }
  let { suit, total, limit, faceDown = false }: Props = $props()

  // Il totale scorre fino al nuovo valore, cosi' si vede chi ha preso quanto.
  const shown = new Tween(untrack(() => total), { easing: cubicOut })
  $effect(() => {
    void shown.set(total, { duration: prefersReducedMotion.current ? 0 : 700 })
  })

  const digits = $derived(Math.round(shown.current))
  // "Vicino" = un solo jolly in mano (25) basta per uscire.
  const close = $derived(limit - total <= 25)
</script>

<Card {faceDown}>
  <div class={['faccia', { close }]} style:--seme={suit.color}>
    <span class="seme"><Pip {suit} /></span>
    <span class={['totale', { lungo: digits > 99 }]}>{digits}</span>
    <span class="seme sotto"><Pip {suit} /></span>
    <span class="livello" style:--quota={Math.min(shown.current / limit, 1)}></span>
  </div>
</Card>

<style>
  .faccia { position: absolute; inset: 0; display: grid; place-items: center; }
  .seme { position: absolute; top: 7cqw; left: 7cqw; font-size: 21cqw; }
  .sotto { inset: auto 7cqw 10cqw auto; rotate: 180deg; }
  .totale {
    font: 650 62cqw/1 var(--indice);
    letter-spacing: -0.03em;
    color: var(--inchiostro);
    transition: color 0.4s 0.5s;
  }
  .lungo { font-size: 47cqw; }
  .close .totale { color: var(--rosso); }

  /* Quanto manca all'uscita: il bordo in basso si riempie fino al limite. */
  .livello { position: absolute; inset: auto 0 0; height: 5cqw; background: #e4dcc4; }
  .livello::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--inchiostro-tenue);
    transform-origin: left;
    transform: scaleX(var(--quota));
  }
  .close .livello::after { background: var(--rosso); }
</style>
