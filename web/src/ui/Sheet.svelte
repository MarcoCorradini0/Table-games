<script lang="ts">
  import type { Snippet } from 'svelte'
  import { cubicOut } from 'svelte/easing'
  import { prefersReducedMotion } from 'svelte/motion'
  import { fly } from 'svelte/transition'
  import { modal } from './modal'

  /** Foglio che sale dal basso. Si chiude con Esc, col tasto indietro o toccando fuori. */
  interface Props { label: string; onclose: () => void; children: Snippet }
  let { label, onclose, children }: Props = $props()

  const move = $derived({ y: 500, opacity: 1, easing: cubicOut, duration: prefersReducedMotion.current ? 0 : 280 })
</script>

<dialog
  aria-label={label}
  {@attach modal}
  transition:fly={move}
  oncancel={(e) => { e.preventDefault(); onclose() }}
  {onclose}
  onclick={(e) => { if (e.target === e.currentTarget) onclose() }}
>
  <div class="contenuto">{@render children()}</div>
</dialog>

<style>
  dialog {
    width: calc(100% - 1rem);
    max-width: 33rem;
    max-height: calc(100dvh - 1rem);
    margin: auto auto calc(0.5rem + env(safe-area-inset-bottom));
    padding: 0;
    border: 0;
    border-radius: 1.75rem;
    background: linear-gradient(155deg, rgb(255 255 255 / 0.2), rgb(255 255 255 / 0.05) 30%, rgb(255 255 255 / 0.08)), rgb(8 50 35 / 0.72);
    box-shadow: var(--filo), 0 0 3rem rgb(0 18 10 / 0.5);
    -webkit-backdrop-filter: blur(22px) saturate(1.6);
    backdrop-filter: blur(22px) saturate(1.6);
    color: var(--su-panno);
    outline: none;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  dialog::backdrop { background: rgb(2 16 10 / 0.5); animation: scurisce 0.28s; }
  .contenuto { padding: 1.1rem var(--bordo) 1rem; }
  @keyframes scurisce { from { opacity: 0; } }
</style>
