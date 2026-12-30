<script lang="ts">
  import Sheet from './Sheet.svelte'

  interface Props { title: string; text: string; yes: string; no: string; onyes: () => void; onclose: () => void }
  let { title, text, yes, no, onyes, onclose }: Props = $props()
</script>

<Sheet label={title} {onclose}>
  <h2>{title}</h2>
  <p>{text}</p>
  <button class="principale" onclick={onyes}>{yes}</button>
  <button class="discreto" onclick={onclose}>{no}</button>
</Sheet>

<style>
  h2 { font-size: 1.6rem; }
  p { margin: 0.5rem 0 1.25rem; }
  .discreto { display: flex; margin: 0.75rem auto 0; }
</style>
