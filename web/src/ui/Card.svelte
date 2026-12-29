<script lang="ts">
  import type { Snippet } from 'svelte'

  /** Una carta con fronte e dorso. Girata = dorso in vista. */
  let { faceDown = false, children }: { faceDown?: boolean; children?: Snippet } = $props()
</script>

<div class={['carta', { girata: faceDown }]}>
  <div class="lato fronte">{@render children?.()}</div>
  <div class="lato dorso"></div>
</div>

<style>
  .carta {
    position: relative;
    width: 100%;
    aspect-ratio: 5 / 7;
    container-type: inline-size;
    transform-style: preserve-3d;
    transform: perspective(600px) rotateY(0deg);
    transition: transform var(--giro, 0.7s) var(--gira) var(--attesa, 0s);
  }
  .girata { transform: perspective(600px) rotateY(180deg); }

  .lato {
    position: absolute;
    inset: 0;
    overflow: hidden;
    border-radius: 9cqw;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    box-shadow: 0 0 0 1px rgb(0 0 0 / 0.14), 0 0.35rem 0.7rem rgb(0 20 10 / 0.38);
  }
  .fronte { background: var(--carta); color: var(--inchiostro); }

  /* Dorso classico: losanghe bordeaux dentro una cornice avorio. */
  .dorso {
    transform: rotateY(180deg);
    border: 6cqw solid var(--carta);
    background-color: var(--bordeaux);
    background-image:
      repeating-linear-gradient(45deg, rgb(253 248 234 / 0.5) 0 1px, transparent 1px 9cqw),
      repeating-linear-gradient(-45deg, rgb(253 248 234 / 0.5) 0 1px, transparent 1px 9cqw);
  }
</style>
