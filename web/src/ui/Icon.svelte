<script lang="ts" module>
  /** Le icone dei comandi, nel colore del testo accanto. */
  const PATHS = {
    share: 'M8.2 10.7l7.6-4.4M8.2 13.3l7.6 4.4',
    install: 'M12 3.5v11.5M7 10.5l5 5 5-5M4.5 20.5h15',
    cards: 'M10.2 3.6l8.9 2.4a1.4 1.4 0 0 1 1 1.7l-2.6 9.7a1.4 1.4 0 0 1-1.7 1l-.8-.2M4.4 6.5h8.2A1.4 1.4 0 0 1 14 7.9v11.2a1.4 1.4 0 0 1-1.4 1.4H4.4A1.4 1.4 0 0 1 3 19.1V7.9a1.4 1.4 0 0 1 1.4-1.4z',
    undo: 'M8.5 4.5L4 9l4.5 4.5M4.5 9H14a5.5 5.5 0 0 1 0 11H8',
    hint: 'M9.5 20.5h5M8.5 16.5c0-2-2.5-3.3-2.5-6.7a6 6 0 0 1 12 0c0 3.4-2.5 4.7-2.5 6.7z',
    add: 'M12 4.5v15M4.5 12h15',
    turn: 'M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.5 3v4.5H15',
    finish: 'M4 13l5 5L20 6.5',
    home: 'M4 11.5L12 4.5l8 7M6.5 9.8v9.7h11V9.8',
    back: 'M14.5 5.5L8 12l6.5 6.5',
    rules: 'M9.5 6.5h10M9.5 12h10M9.5 17.5h10M4.7 6.5h.1M4.7 12h.1M4.7 17.5h.1',
    fast: 'M5 6l6.5 6L5 18M12.5 6l6.5 6-6.5 6',
    leave: 'M6 21V4M6 4.5h12l-2.5 4 2.5 4H6',
    remove: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.3 11v5M13.7 11v5',
    chip: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21',
  }
  export type IconName = keyof typeof PATHS
</script>

<script lang="ts">
  let { name }: { name: IconName } = $props()
</script>

<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d={PATHS[name]} />
  {#if name === 'share'}
    <g fill="currentColor"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /></g>
  {/if}
</svg>

<style>
  svg { width: 1.35rem; height: 1.35rem; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
</style>
