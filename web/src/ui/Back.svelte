<script lang="ts">
  import { go } from '../store.svelte'
  import Icon from './Icon.svelte'

  /** Il bottone in alto a sinistra: riporta all'inizio, o alla schermata prima. */
  let { to = '/', label = 'Inizio' }: { to?: string; label?: string } = $props()
</script>

<button class="discreto" onclick={() => go(to)}><Icon name={label === 'Inizio' ? 'home' : 'back'} />{label}</button>
