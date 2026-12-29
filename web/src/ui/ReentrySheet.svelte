<script lang="ts">
  import { activePlayers, checkReentryPoints, type MatchState } from '../game/scala40'
  import type { Match, PlayerId } from '../game/types'
  import Keypad from './Keypad.svelte'
  import Sheet from './Sheet.svelte'

  interface Props {
    match: Match
    state: MatchState
    player: PlayerId
    onreenter: (points: number) => void
    onstayout: () => void
    onclose: () => void
  }
  let { match, state: now, player, onreenter, onstayout, onclose }: Props = $props()

  let typed = $state('')

  const nameOf = (id: PlayerId) => match.players.find((p) => p.id === id)!.name
  const problem = $derived(typed === '' ? 'vuoto' : checkReentryPoints(Number(typed), match.rules))
  /** La regola piu' comune: si riparte dai punti di chi e' messo peggio tra chi e' in gioco. */
  const highest = $derived(activePlayers(match, now).reduce((a, b) => (now.totals[b]! > now.totals[a]! ? b : a)))
  const left = $derived(match.rules.maxReentries === null ? null : match.rules.maxReentries - now.reentries[player]!)

  const confirm = () => { if (!problem) onreenter(Number(typed)) }
</script>

<Sheet label="Rientro di {nameOf(player)}" {onclose}>
  <h2>{nameOf(player)} esce con {now.totals[player]}</h2>
  <p>
    Rientra?
    {#if left !== null}{left === 1 ? 'Ha ancora un rientro.' : `Ha ancora ${left} rientri.`}{/if}
  </p>

  <div class="riga">
    <span>Riparte da</span>
    <output class={{ errore: typed !== '' && problem !== null }}>{typed}</output>
    <button class="scelta" onclick={() => (typed = String(now.totals[highest]))}>
      Come {nameOf(highest)}: {now.totals[highest]}
    </button>
  </div>
  {#if typed !== '' && problem}<p class="errore" role="alert">{problem}</p>{/if}

  <Keypad value={typed} onchange={(v) => (typed = v)} onenter={confirm} />
  <button class="principale" disabled={problem !== null} onclick={confirm}>
    {problem ? 'Scrivi da quanto riparte' : `Rientra con ${typed}`}
  </button>
  <button class="discreto fuori" onclick={onstayout}>{nameOf(player)} resta fuori</button>
</Sheet>

<style>
  h2 { font-size: 1.6rem; }
  p { margin-top: 0.25rem; font-size: 1.15rem; }
  .riga { display: flex; align-items: center; flex-wrap: wrap; gap: 0.75rem; margin: 1rem 0; font-size: 1.15rem; }
  output { min-width: 3.5rem; height: 2.5rem; border-bottom: 2px solid var(--ottone-scuro); font: 650 2rem/2.5rem var(--indice); text-align: right; }
  .errore { margin-bottom: 0.75rem; }
  .scelta { margin-left: auto; min-height: 2.75rem; padding: 0 0.9rem; border: 2px solid var(--inchiostro-tenue); border-radius: 0.5rem; font-weight: 500; }
  .principale { margin-top: 0.9rem; }
  .fuori { display: block; margin: 0.6rem auto 0; font-weight: 500; }
</style>
