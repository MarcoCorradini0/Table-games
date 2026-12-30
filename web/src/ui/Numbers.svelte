<script lang="ts">
  import type { Row } from './numbers'

  /** Le statistiche di un gioco, una per riga. */
  let { rows }: { rows: readonly Row[] } = $props()
</script>

<dl>
  {#each rows as [name, value] (name)}<div><dt>{name}</dt><dd>{value}</dd></div>{/each}
</dl>

<style>
  dl { margin: 1rem 0 1.25rem; }
  div { display: flex; justify-content: space-between; gap: 1rem; padding: 0.3rem 0; }
  div + div { border-top: 1px solid color-mix(in srgb, currentColor 16%, transparent); }
  dd { margin: 0; font-weight: 700; text-align: right; }
</style>
