<script lang="ts">
  /** Le icone dei comandi, nel colore del testo accanto. */
  let { name }: { name: 'share' | 'install' } = $props()
</script>

<svg viewBox="0 0 24 24" aria-hidden="true">
  {#if name === 'share'}
    <path d="M8.2 10.7l7.6-4.4M8.2 13.3l7.6 4.4" />
    <g fill="currentColor"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /></g>
  {:else}
    <path d="M12 3.5v11.5M7 10.5l5 5 5-5M4.5 20.5h15" />
  {/if}
</svg>

<style>
  svg { width: 1.35rem; height: 1.35rem; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
</style>
