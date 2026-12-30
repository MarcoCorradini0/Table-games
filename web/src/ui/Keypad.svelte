<script lang="ts">
  import type { Snippet } from 'svelte'

  /** Tastierino grande: con le carte in mano si segna con un pollice solo. */
  interface Props { value: string; onchange: (value: string) => void; onenter?: () => void; extra?: Snippet }
  let { value, onchange, onenter, extra }: Props = $props()

  const digit = (d: string) => { if (value.length < 3 || value === '0') onchange(value === '0' ? d : value + d) }
  const erase = () => onchange(value.slice(0, -1))

  function onkeydown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (/^\d$/.test(e.key)) digit(e.key)
    else if (e.key === 'Backspace') erase()
    else if (e.key === 'Enter' && onenter) onenter()
    else return
    e.preventDefault()
  }
</script>

<svelte:window {onkeydown} />

<div class="tasti">
  {#each '123456789' as d (d)}
    <button type="button" onclick={() => digit(d)}>{d}</button>
  {/each}
  {#if extra}{@render extra()}{:else}<span></span>{/if}
  <button type="button" onclick={() => digit('0')}>0</button>
  <button type="button" aria-label="Cancella cifra" onclick={erase}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h13v14H8l-6-7zM11 9l6 6M17 9l-6 6" /></svg>
  </button>
</div>

<style>
  .tasti { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.4rem; }
  .tasti > :global(button) {
    display: grid;
    place-content: center;
    min-height: 3.1rem;
    border-radius: 0.9rem;
    background: var(--lastra);
    box-shadow: var(--filo), 0 0.15rem 0.5rem rgb(0 18 10 / 0.25);
    font: 650 1.7rem/1 var(--indice);
  }
  .tasti > :global(button:active) { filter: brightness(1.4); scale: 0.96; }
  svg { width: 1.8rem; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linejoin: round; stroke-linecap: round; }
</style>
