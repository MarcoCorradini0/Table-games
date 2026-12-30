<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { backOut, cubicInOut, cubicOut } from 'svelte/easing'
  import { prefersReducedMotion } from 'svelte/motion'
  import { crossfade, scale, slide } from 'svelte/transition'
  import { app, go, newId } from '../store.svelte'
  import {
    correctHand, initialState, leaders, pendingPlayers, record, timeline, turn, undoLast, type Correction,
  } from '../game/scala40'
  import type { GameEvent, HandEvent, Match, PlayerId } from '../game/types'
  import Back from '../ui/Back.svelte'
  import ConfirmSheet from '../ui/ConfirmSheet.svelte'
  import Crown from '../ui/Crown.svelte'
  import HandSheet from '../ui/HandSheet.svelte'
  import Icon from '../ui/Icon.svelte'
  import PlayerCard from '../ui/PlayerCard.svelte'
  import ReentrySheet from '../ui/ReentrySheet.svelte'
  import ShareLink from '../ui/ShareLink.svelte'
  import Winner from '../ui/Winner.svelte'
  import { suitOf } from '../ui/suits'

  let { match }: { match: Match } = $props()

  /** Quanto dura il "momento" dopo una mano: i punti scorrono, poi le carte si girano. */
  const SETTLE_MS = 1700

  const states = $derived(timeline(match))
  const now = $derived(states.at(-1) ?? initialState(match))
  const pending = $derived(pendingPlayers(match, now))
  const next = $derived(turn(match, now))
  /** Finché non si sa chi rientra il mazzo resta dov'era: il prossimo turno dipende da quello. */
  const dealerShown = $derived(pending.length ? now.lastDealer : next.dealer)
  const ahead = $derived(leaders(match, now))
  const lastEvent = $derived(match.events.at(-1))

  let writing = $state(false)
  let editing = $state<HandEvent | null>(null)
  let confirming = $state<Correction | null>(null)
  let deleting = $state(false)
  /** L'utente ha chiuso la finestra (rientro o vincitore) per guardare il foglio. */
  let dismissed = $state(false)
  let settling = $state(false)
  let settleTimer: ReturnType<typeof setTimeout> | undefined

  // Aprendo una partita già finita si vede il foglio, non di nuovo la festa.
  dismissed = untrack(() => now.winner !== null)
  // Le carte si distribuiscono solo la prima volta.
  const dealing = untrack(() => match.events.length === 0)

  const nameOf = (id: PlayerId) => match.players.find((p) => p.id === id)!.name
  const beforeEvent = (index: number) => states[index - 1] ?? initialState(match)

  const rows = $derived(match.events.map((event, index) => ({
    event, before: beforeEvent(index), after: states[index]!,
  })))

  const undoLabel = $derived(
    !lastEvent ? null
    : lastEvent.type === 'hand' ? `Annulla la mano ${now.handsPlayed}`
    : lastEvent.type === 'reentry' ? `Annulla il rientro di ${nameOf(lastEvent.player)}`
    : `Annulla l'uscita di ${nameOf(lastEvent.player)}`)

  function settle(ms: number) {
    clearTimeout(settleTimer)
    settling = true
    dismissed = false
    settleTimer = setTimeout(() => { settling = false }, prefersReducedMotion.current ? 0 : ms)
  }

  function add(event: GameEvent, ms = SETTLE_MS) {
    app.replaceMatch(record(match, event))
    settle(ms)
  }

  function saveCorrection(correction: Correction) {
    app.replaceMatch(correction.match)
    confirming = null
    settle(SETTLE_MS)
  }

  function correct(hand: HandEvent) {
    editing = null
    const correction = correctHand(match, hand)
    if (correction.lostHands > 0) confirming = correction
    else saveCorrection(correction)
  }

  function undo() {
    app.replaceMatch(undoLast(match))
    settle(0)
  }

  function rematch() {
    const id = newId()
    app.addMatch({ ...match, id, createdAt: Date.now(), firstDealer: next.dealer, events: [] })
    go(`/partita/${id}`, true)
  }

  function remove() {
    go('/', true)
    app.deleteMatch(match.id)
  }

  const [send, receive] = crossfade({ duration: 500, easing: cubicInOut, fallback: () => ({ duration: 0 }) })

  // La corona vola da una carta all'altra quando i punti hanno finito di scorrere.
  const [giveCrown, takeCrown] = crossfade({
    duration: 650,
    easing: cubicInOut,
    fallback: (node) => scale(node, { start: 0.2, duration: prefersReducedMotion.current ? 0 : 450, easing: backOut }),
  })
  const crown = $derived({ key: 'corona', delay: prefersReducedMotion.current ? 0 : 600 })

  let sheet: HTMLElement
  // La mano appena scritta deve essere sempre in vista.
  $effect(() => {
    void match.events.length
    const timer = setTimeout(() => sheet.scrollTo({ top: sheet.scrollHeight, behavior: 'smooth' }), 260)
    return () => clearTimeout(timer)
  })

  // Lo schermo resta acceso mentre il telefono è sul tavolo.
  onMount(() => {
    let lock: WakeLockSentinel | undefined
    const keepAwake = async () => {
      if (document.visibilityState !== 'visible') return
      try { lock = await navigator.wakeLock?.request('screen') } catch { /* batteria scarica: pazienza */ }
    }
    void keepAwake()
    document.addEventListener('visibilitychange', keepAwake)
    return () => {
      document.removeEventListener('visibilitychange', keepAwake)
      clearTimeout(settleTimer)
      void lock?.release()
    }
  })
</script>

<div class="schermata" style:--giocatori={match.players.length}>
  <header>
    <Back />
    <p>Si esce a {match.rules.limit}</p>
  </header>

  <div class="carte colonne">
    {#each match.players as player, seat (player.id)}
      {const out = $derived(now.status[player.id] !== 'in')}
      {const first = $derived(ahead.includes(player.id))}
      <div
        class={['giocatore', { distribuita: dealing, fuori: out, primo: first }]}
        style:--posto={seat}
        role="group"
        aria-label="{player.name}: {now.totals[player.id]} punti{out ? ', fuori' : first ? ', in vantaggio' : ''}{dealerShown === player.id ? ', dà le carte' : ''}"
      >
        <span class="corona">
          {#if first}<span in:takeCrown|global={crown} out:giveCrown={crown}><Crown /></span>{/if}
        </span>
        <span class="nome">{player.name}</span>
        <div class="posa" style:--attesa={out && settling ? '0.75s' : '0s'}>
          <PlayerCard suit={suitOf(seat)} total={now.totals[player.id]!} limit={match.rules.limit} faceDown={out} />
          {#if dealerShown === player.id && now.winner === null}
            <span class="mazziere" in:receive={{ key: 'mazzo' }} out:send={{ key: 'mazzo' }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6.5" width="10" height="14" rx="1.5" /><path d="M8 3.5h10.5A1.5 1.5 0 0 1 20 5v12.5" /></svg>
            </span>
          {/if}
        </div>
      </div>
    {/each}
  </div>

  <div class="foglio" bind:this={sheet}>
    {#if rows.length === 0}
      <p class="vuoto">Il foglio è pronto. A fine mano segna chi ha chiuso e i punti degli altri.</p>
    {/if}
    <ol>
      {#each rows as { event, before, after } (event.id)}
        <li transition:slide={{ duration: prefersReducedMotion.current ? 0 : 250, easing: cubicOut }}>
          {#if event.type === 'hand'}
            <button
              class="mano colonne"
              aria-label="Mano {after.handsPlayed}, ha chiuso {nameOf(event.closer)}. Tocca per correggere"
              onclick={() => (editing = event)}
            >
              <span class="numero">{after.handsPlayed}</span>
              {#each match.players as { id } (id)}
                {const score = $derived(event.scores[id])}
                <span class="cella">
                  {#if id === event.closer}
                    <b class="chiude">0</b><small>{after.totals[id]}</small>
                  {:else if score}
                    <b class={{ pieno: !score.opened }}>{score.points}</b><small>{before.totals[id]! + score.points}</small>
                  {/if}
                </span>
              {/each}
            </button>
          {:else}
            <p class="nota">
              {nameOf(event.player)}
              {event.type === 'reentry' ? `rientra con ${event.points}` : 'resta fuori'}
            </p>
          {/if}
        </li>
      {/each}
    </ol>
  </div>

  <footer>
    {#if now.winner !== null}
      <p>Ha vinto {nameOf(now.winner)}</p>
      <button class="principale" onclick={rematch}>Rivincita</button>
      <div class="invia"><ShareLink matches={[match]} label="Condividi la partita" /></div>
    {:else if pending.length}
      <p><b>{nameOf(pending[0]!)}</b> esce con {now.totals[pending[0]!]}</p>
      <button class="principale" onclick={() => (dismissed = false)}>{nameOf(pending[0]!)} rientra?</button>
    {:else}
      <p>Dà le carte <b>{nameOf(next.dealer)}</b>, inizia <b>{nameOf(next.starter)}</b></p>
      <button class="principale" onclick={() => (writing = true)}>Segna la mano {now.handsPlayed + 1}</button>
    {/if}
    <div class="altro">
      {#if undoLabel}<button class="discreto" onclick={undo}><Icon name="undo" />{undoLabel}</button>{/if}
      <button class="discreto" aria-label="Elimina la partita" onclick={() => (deleting = true)}><Icon name="remove" />Elimina</button>
    </div>
  </footer>
</div>

{#if writing}
  <HandSheet {match} before={now} onclose={() => (writing = false)} onsave={(hand) => { writing = false; add(hand) }} />
{:else if editing}
  <HandSheet
    {match}
    before={beforeEvent(match.events.findIndex((e) => e.id === editing?.id))}
    existing={editing}
    onclose={() => (editing = null)}
    onsave={correct}
  />
{:else if confirming}
  {const change = $derived(confirming)}
  <ConfirmSheet
    title="Cambia chi era in gioco"
    text={change.lostHands === 1
      ? 'Con questa correzione la mano successiva non torna più e va segnata di nuovo.'
      : `Con questa correzione le ${change.lostHands} mani successive non tornano più e vanno segnate di nuovo.`}
    yes="Correggi lo stesso"
    no="Lascia com'era"
    onyes={() => saveCorrection(change)}
    onclose={() => (confirming = null)}
  />
{:else if deleting}
  <ConfirmSheet
    title="Eliminare la partita?"
    text="Il foglio e tutti i punti spariscono dal telefono, anche dalle statistiche."
    yes="Elimina la partita"
    no="Tienila"
    onyes={remove}
    onclose={() => (deleting = false)}
  />
{:else if !settling && !dismissed && now.winner !== null}
  <Winner {match} state={now} onrematch={rematch} onhome={() => go('/')} onclose={() => (dismissed = true)} />
{:else if !settling && !dismissed && pending.length}
  {#key pending[0]}
    <ReentrySheet
      {match}
      state={now}
      player={pending[0]!}
      onreenter={(points) => add({ type: 'reentry', id: newId(), at: Date.now(), player: pending[0]!, points }, 900)}
      onstayout={() => add({ type: 'stayOut', id: newId(), at: Date.now(), player: pending[0]! }, 300)}
      onclose={() => (dismissed = true)}
    />
  {/key}
{/if}

<style>
  .schermata { display: flex; flex-direction: column; height: 100dvh; }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: calc(0.4rem + env(safe-area-inset-top)) var(--bordo) 0.4rem;
    color: var(--su-panno-tenue);
  }
  header :global(.discreto) { color: var(--su-panno); }

  /* Carte e foglio usano le stesse colonne: ogni punto cade sotto la carta di chi l'ha preso. */
  .colonne {
    display: grid;
    grid-template-columns: 1.6rem repeat(var(--giocatori), minmax(0, 1fr));
    padding-inline: calc(var(--bordo) - 0.5rem) var(--bordo);
  }

  .carte { padding-bottom: 1.3rem; }
  .carte::before { content: ''; }
  .giocatore { display: grid; justify-items: center; align-content: end; gap: 0.35rem; padding-inline: 0.2rem; }
  .nome {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
    font-size: clamp(1rem, calc(1.55rem - var(--giocatori) * 0.08rem), 1.4rem);
    transition: opacity 0.4s;
  }
  .fuori .nome { opacity: 0.6; }
  .corona { display: grid; height: 1.6rem; margin-bottom: -0.35rem; font-size: 1.45rem; }
  .primo .nome { font-weight: 700; }
  .posa { position: relative; width: 100%; max-width: 7.5rem; }
  /* Chi è in testa ha anche la carta bordata d'ottone. */
  .posa::before {
    content: '';
    position: absolute;
    inset: -4px;
    border-radius: 0.8rem;
    background: var(--ottone);
    opacity: 0;
    transition: opacity 0.35s;
  }
  .primo .posa::before { opacity: 1; transition: opacity 0.5s 1.1s; }

  .distribuita .posa { animation: distribuisci 0.55s cubic-bezier(0.2, 0.8, 0.3, 1) backwards calc(var(--posto) * 0.11s); }
  @keyframes distribuisci {
    from { transform: translate(calc((var(--giocatori) / 2 - var(--posto)) * 60%), 70vh) rotate(-50deg); }
  }

  .mazziere {
    position: absolute;
    left: calc(50% - 0.875rem);
    bottom: -0.9rem;
    display: grid;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 50%;
    background: var(--ottone);
    box-shadow: 0 2px 0 var(--ottone-scuro), 0 0.3rem 0.5rem rgb(0 20 10 / 0.4);
  }
  .mazziere svg { width: 1.15rem; fill: none; stroke: #2a1c02; stroke-width: 2; stroke-linecap: round; }
  .mazziere rect { fill: #2a1c02; }

  /* Il foglio a quadretti da mezzo centimetro: una mano occupa tre quadretti. */
  .foglio {
    --q: 0.95rem;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    background:
      linear-gradient(var(--quadretti) 1px, transparent 1px) 0 0 / var(--q) var(--q) local,
      linear-gradient(90deg, var(--quadretti) 1px, transparent 1px) 0 0 / var(--q) var(--q) local,
      var(--foglio);
    color: var(--inchiostro);
    box-shadow: 0 0.3rem 1rem rgb(0 20 10 / 0.35);
  }
  .vuoto { max-width: 19rem; margin: calc(var(--q) * 3) auto; padding: 0.5rem 1rem; background: var(--foglio); text-align: center; font-size: 1.2rem; }

  .mano { width: 100%; height: calc(var(--q) * 3); align-items: center; }
  .mano:active { background: rgb(217 174 79 / 0.28); }
  .mano:focus-visible { outline-offset: -3px; }
  .numero { color: var(--inchiostro-tenue); font-size: 1rem; text-align: left; }
  .cella { display: flex; align-items: baseline; justify-content: center; gap: 0.3rem; min-width: 0; }
  .cella b { font: 650 1.5rem/1 var(--indice); }
  .cella small { color: var(--inchiostro-tenue); font-size: 0.9rem; }
  .pieno { color: var(--rosso); }
  .chiude { display: grid; place-items: center; width: 1.7rem; height: 1.7rem; border: 2px solid var(--ottone-scuro); border-radius: 50%; }

  /* Con tanti giocatori la colonna è stretta: totale sotto ai punti. */
  .schermata:has(.giocatore:nth-child(5)) .cella { flex-direction: column; align-items: center; gap: 0; }
  .schermata:has(.giocatore:nth-child(5)) .cella b { font-size: 1.3rem; }
  .schermata:has(.giocatore:nth-child(5)) .chiude { width: 1.45rem; height: 1.45rem; }

  .nota { height: calc(var(--q) * 2); padding-inline: calc(var(--bordo) + 1.1rem); color: var(--bordeaux); font-weight: 700; line-height: calc(var(--q) * 2); }

  footer { padding: 0.75rem var(--bordo) calc(0.4rem + env(safe-area-inset-bottom)); text-align: center; }
  footer p { margin-bottom: 0.6rem; font-size: 1.2rem; }
  .invia { margin-top: 0.7rem; }
  .altro { display: flex; justify-content: space-between; gap: 0.5rem; margin-top: 0.7rem; color: var(--su-panno-tenue); }
  .altro .discreto:only-child { margin-inline: auto; }
</style>
