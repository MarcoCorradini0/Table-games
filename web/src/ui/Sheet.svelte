<script lang="ts">
  import type { Snippet } from 'svelte'
  import { cubicOut } from 'svelte/easing'
  import { prefersReducedMotion } from 'svelte/motion'
  import { fly } from 'svelte/transition'

  /** Foglio che sale dal basso. Si chiude con Esc, col tasto indietro o toccando fuori. */
  interface Props { label: string; onclose: () => void; children: Snippet }
  let { label, onclose, children }: Props = $props()

  const move = $derived({ y: 500, opacity: 1, easing: cubicOut, duration: prefersReducedMotion.current ? 0 : 280 })

  const open = (dialog: HTMLDialogElement) => dialog.showModal()
</script>

<dialog
  aria-label={label}
  {@attach open}
  transition:fly={move}
  oncancel={(e) => { e.preventDefault(); onclose() }}
  {onclose}
  onclick={(e) => { if (e.target === e.currentTarget) onclose() }}
>
  <div class="contenuto">{@render children()}</div>
</dialog>

<style>
  dialog {
    width: 100%;
    max-width: 34rem;
    max-height: 100dvh;
    margin: auto auto 0;
    padding: 0;
    border: 0;
    border-radius: 1.25rem 1.25rem 0 0;
    background: var(--foglio);
    color: var(--inchiostro);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  dialog::backdrop { background: rgb(3 24 15 / 0.66); animation: scurisce 0.28s; }
  .contenuto { padding: 1.25rem var(--bordo) calc(1.25rem + env(safe-area-inset-bottom)); }
  @keyframes scurisce { from { opacity: 0; } }
</style>
