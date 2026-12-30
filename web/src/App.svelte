<script lang="ts">
  import { app } from './store.svelte'
  import Exchange from './screens/Exchange.svelte'
  import Home from './screens/Home.svelte'
  import MatchScreen from './screens/MatchScreen.svelte'
  import NewMatch from './screens/NewMatch.svelte'
  import PlayerStats from './screens/PlayerStats.svelte'
  import Poker from './screens/Poker.svelte'
  import Receive from './screens/Receive.svelte'
  import Solitaire from './screens/Solitaire.svelte'
  import Stats from './screens/Stats.svelte'

  const matchId = $derived(app.route.match(/^\/partita\/(\w+)$/)?.[1])
  const received = $derived(app.route.match(/^\/ricevi\/([\w-]+)$/)?.[1])
  const playerKey = $derived.by(() => {
    const encoded = app.route.match(/^\/statistiche\/(.+)$/)?.[1]
    try { return encoded && decodeURIComponent(encoded) } catch { return undefined }
  })
  const solo = $derived(app.route === '/numeri/solitario' ? 'solitario' : app.route === '/numeri/poker' ? 'poker' : undefined)
  const match = $derived(matchId ? app.match(matchId) : undefined)

  // Ogni schermata si apre dall'alto.
  $effect(() => {
    void app.route
    scrollTo(0, 0)
  })

  // Aggiorna l'app solo dalla schermata iniziale: mai mentre si sta segnando.
  $effect(() => {
    if (app.route === '/' && app.applyUpdate) app.applyUpdate()
  })
</script>

{#if app.saveFailed}
  <p class="avviso" role="alert">
    Il telefono non sta salvando la partita. Libera un po' di spazio o esci dalla navigazione privata.
  </p>
{/if}

{#if match}
  {#key match.id}<MatchScreen {match} />{/key}
{:else if app.route === '/nuova'}
  <NewMatch />
{:else if received}
  <Receive code={received} />
{:else if app.route === '/solitario'}
  <Solitaire />
{:else if app.route === '/poker'}
  <Poker />
{:else if app.route === '/scambio'}
  <Exchange />
{:else if playerKey}
  <PlayerStats {playerKey} />
{:else if solo || app.route.startsWith('/statistiche')}
  <Stats game={solo ?? 'scala40'} />
{:else}
  <Home />
{/if}

<style>
  .avviso { padding: 0.75rem var(--bordo); background: var(--bordeaux); color: var(--carta); font-weight: 500; }
</style>
