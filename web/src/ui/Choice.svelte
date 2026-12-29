<script lang="ts" generics="T extends number">
  /** Una scelta tra poche, a caselle grandi. */
  interface Props { legend: string; name: string; options: readonly { value: T; title: string; note: string }[]; value: T }
  let { legend, name, options, value = $bindable() }: Props = $props()
</script>

<fieldset>
  <legend>{legend}</legend>
  {#each options as o (o.value)}
    <label><input type="radio" {name} value={o.value} bind:group={value} /><strong>{o.title}</strong><span>{o.note}</span></label>
  {/each}
</fieldset>

<style>
  fieldset { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 0.6rem; margin: 0.75rem 0 0; padding: 0; border: 0; }
  legend { padding: 0; margin-bottom: 0.4rem; }
  label {
    position: relative;
    display: grid;
    align-content: start;
    padding: 0.7rem 0.65rem;
    border: 2px solid rgb(22 38 31 / 0.25);
    border-radius: 0.75rem;
    cursor: pointer;
  }
  strong { font: 650 1.35rem/1.1 var(--indice); }
  span { color: var(--inchiostro-tenue); font-size: 1rem; line-height: 1.25; }
  label:has(:checked) { border-color: var(--panno); background: var(--carta); }
  label:has(:focus-visible) { outline: 3px solid var(--ottone); outline-offset: 2px; }
  input { position: absolute; opacity: 0; }
</style>
