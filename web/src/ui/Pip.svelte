<script lang="ts">
  import type { Suit } from './suits'

  let { suit }: { suit: Suit } = $props()
</script>

<svg viewBox="0 0 24 24" aria-hidden="true" fill={suit.color}><path d={suit.path} /></svg>

<style>
  svg { display: block; width: 1em; height: 1em; flex: none; }
</style>
