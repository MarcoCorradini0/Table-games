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

  /* Dorso di vetro rubino: le losanghe classiche, con la luce che lo attraversa di traverso. */
  .dorso {
    transform: rotateY(180deg);
    background:
      linear-gradient(125deg, rgb(255 255 255 / 0.42), transparent 32%, transparent 62%, rgb(255 255 255 / 0.2)),
      repeating-linear-gradient(45deg, rgb(255 226 226 / 0.2) 0 1px, transparent 1px 11cqw),
      repeating-linear-gradient(-45deg, rgb(255 226 226 / 0.2) 0 1px, transparent 1px 11cqw),
      radial-gradient(110% 90% at 50% 100%, #d93a4c, #a31d33 55%, #7d1a33);
  }
  .dorso::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 2.5cqw rgb(255 236 230 / 0.62), inset 0 0 0 6cqw rgb(125 26 51 / 0.55), inset 0 0 0 7cqw rgb(255 236 230 / 0.35);
  }
</style>
