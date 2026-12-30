<script lang="ts">
  import { untrack } from 'svelte'
  import { newId } from '../store.svelte'
  import { MAX_HAND_POINTS, activePlayers, checkHandScore, type MatchState } from '../game/scala40'
  import type { HandEvent, HandScore, Match, PlayerId } from '../game/types'
  import Keypad from './Keypad.svelte'
  import Pip from './Pip.svelte'
  import Sheet from './Sheet.svelte'
  import { suitOf } from './suits'

  interface Props {
    match: Match
    /** Com'era la partita prima di questa mano. */
    before: MatchState
    /** Presente quando si corregge una mano già segnata. */
    existing?: HandEvent | undefined
    onsave: (hand: HandEvent) => void
    onclose: () => void
  }
  let { match, before, existing, onsave, onclose }: Props = $props()

  const notOpenedPoints = $derived(match.rules.notOpenedPoints)
  const active = $derived(activePlayers(match, before))
  const number = $derived(before.handsPlayed + 1)

  let closer = $state<PlayerId | null>(untrack(() => existing?.closer ?? null))
  let typed = $state<Record<PlayerId, string>>(untrack(() =>
    Object.fromEntries(Object.entries(existing?.scores ?? {}).map(([id, s]) => [id, String(s.points)]))))
  let selected = $state<PlayerId | null>(null)

  const losers = $derived(active.filter((id) => id !== closer))
  const current = $derived(selected !== null && losers.includes(selected) ? selected : losers[0]!)

  const nameOf = (id: PlayerId) => match.players.find((p) => p.id === id)!.name
  const suitFor = (id: PlayerId) => suitOf(match.players.findIndex((p) => p.id === id))

  /** 100 secchi vuol dire "non ha aperto", scritto a mano o col suo tasto. */
  function scoreOf(id: PlayerId): HandScore | null {
    const points = Number(typed[id] || 0)
    const score = { points, opened: points !== notOpenedPoints }
    return checkHandScore(score, match.rules) ? null : score
  }

  const missing = $derived(losers.filter((id) => !scoreOf(id)))
  const nextMissing = $derived.by(() => {
    const start = losers.indexOf(current)
    return [...losers.slice(start + 1), ...losers.slice(0, start)].find((id) => !scoreOf(id))
  })

  function type(value: string) {
    typed[current] = value === '0' ? '' : value
  }

  function notOpened() {
    const next = nextMissing
    typed[current] = String(notOpenedPoints)
    if (next) selected = next
  }

  function proceed() {
    if (closer === null || !scoreOf(current)) return
    if (nextMissing) {
      selected = nextMissing
      return
    }
    onsave({
      type: 'hand',
      id: existing?.id ?? newId(),
      at: existing?.at ?? Date.now(),
      closer,
      scores: Object.fromEntries(losers.map((id) => [id, scoreOf(id)!])),
    })
  }
</script>

<Sheet label="Mano {number}" {onclose}>
  {#if closer === null}
    <h2>Chi ha chiuso la mano {number}?</h2>
    <ul class="chi">
      {#each active as id (id)}
        <li>
          <button onclick={() => { closer = id; selected = null }}>
            <span class="cartina"><Pip suit={suitFor(id)} /></span>{nameOf(id)}
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <div class="testa">
      <h2>Ha chiuso {nameOf(closer)}</h2>
      <button class="discreto" onclick={() => (closer = null)}>Cambia</button>
    </div>
    <ul class="punti">
      {#each losers as id (id)}
        {const points = $derived(Number(typed[id] || 0))}
        {const total = $derived(before.totals[id]! + points)}
        <li>
          <button class="tessera" aria-pressed={id === current} onclick={() => (selected = id)}>
            <span class="cartina"><Pip suit={suitFor(id)} /></span>
            <span class="nome">{nameOf(id)}</span>
            <span class="conto">
              {#if points > MAX_HAND_POINTS}
                <span class="errore">massimo {MAX_HAND_POINTS}</span>
              {:else if points}
                <span class={{ errore: total >= match.rules.limit }}>
                  {before.totals[id]} + {points} = {total}{total >= match.rules.limit ? ', esce' : ''}
                </span>
              {:else}
                {before.totals[id]}
              {/if}
            </span>
            <span class="valore">{typed[id] || ''}</span>
          </button>
        </li>
      {/each}
    </ul>
    <Keypad value={typed[current] ?? ''} onchange={type} onenter={proceed}>
      {#snippet extra()}
        <button type="button" class="chiuso" onclick={notOpened}>Non ha aperto<b>{notOpenedPoints}</b></button>
      {/snippet}
    </Keypad>
    <button class="principale" disabled={!scoreOf(current)} onclick={proceed}>
      {#if nextMissing}
        Avanti, {nameOf(nextMissing)}
      {:else if missing.length}
        Scrivi i punti di {nameOf(current)}
      {:else}
        {existing ? `Correggi la mano ${number}` : `Segna la mano ${number}`}
      {/if}
    </button>
  {/if}
</Sheet>

<style>
  h2 { font-size: 1.6rem; }
  .testa { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }

  .chi { display: grid; gap: 0.5rem; margin-top: 1rem; }
  .chi button {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    width: 100%;
    min-height: 3.75rem;
    padding: 0 1rem;
    border-radius: 1.1rem;
    background: var(--lastra);
    box-shadow: var(--filo);
    font-size: 1.35rem;
    font-weight: 500;
  }
  .chi button:active { filter: brightness(1.3); scale: 0.98; }

  .punti { margin: 0.6rem -0.4rem 0.9rem; }
  .punti .cartina { width: 1.6rem; height: 2.1rem; font-size: 1rem; }
  .punti button {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    width: 100%;
    height: 3rem;
    padding: 0 0.6rem;
    border-radius: 0.9rem;
    text-align: left;
  }
  .punti button:focus-visible { outline-offset: -3px; }
  .nome { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 1.2rem; font-weight: 500; }
  .conto { color: var(--su-panno-tenue); font-size: 1.05rem; white-space: nowrap; }
  .valore { min-width: 3.1rem; height: 2.2rem; border-bottom: 2px solid var(--riga); font: 650 1.8rem/2.2rem var(--indice); text-align: right; }
  button[aria-pressed='true'] .valore { border-color: var(--ottone-scuro); }

  .chiuso { font: 500 0.95rem/1.15 var(--testo) !important; }
  .chiuso b { font: 650 1.35rem/1 var(--indice); color: var(--rosso-luce); }
  .principale { margin-top: 0.9rem; }
</style>
