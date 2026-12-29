<script lang="ts">
  /** Le statistiche di un gioco, una per riga. */
  let { rows }: { rows: readonly (readonly [name: string, value: string | number])[] } = $props()
</script>

<dl>
  {#each rows as [name, value] (name)}<div><dt>{name}</dt><dd>{value}</dd></div>{/each}
</dl>

<style>
  dl { margin: 1rem 0 1.25rem; }
  div { display: flex; justify-content: space-between; padding: 0.3rem 0; }
  div + div { border-top: 1px solid rgb(22 38 31 / 0.14); }
  dd { margin: 0; font-weight: 700; }
</style>
