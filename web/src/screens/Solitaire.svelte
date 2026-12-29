<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { fade } from 'svelte/transition'
  import { app, go } from '../store.svelte'
  import { cardName, DECK, rank, suitIndex, type CardId } from '../game/cards'
  import {
    abandoned, began, bestMove, canFinish, DRAW, finishingMove, fits, FOUNDATION, isWon, lift, play, replay, STOCK, WASTE,
    won, type Draw, type Game, type Move,
  } from '../game/klondike'
  import { solve, winnableDeal } from '../game/solver'
  import { loadSolitaire, saveSolitaire, type SavedSolitaire } from '../storage'
  import { cascade } from '../ui/cascade'
  import { clock, percent, plural } from '../ui/format'
  import Icon from '../ui/Icon.svelte'
  import Pip from '../ui/Pip.svelte'
  import PlayingCard from '../ui/PlayingCard.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import { SUITS } from '../ui/suits'

  interface Place { x: number; y: number; z: number; down: boolean; /** Sepolta sotto altre carte: inutile disegnarla. */ buried: boolean }

  const found = loadSolitaire()
  let saved = $state.raw<SavedSolitaire>(found)
  let seconds = $state(found.game?.seconds ?? 0)
  const table = $derived(saved.game && replay(saved.game))
  const moves = $derived(saved.game?.moves.length ?? 0)

  /** Tutte le carte raccolte nel mazzo: prima di distribuire. */
  let gathered = $state(!found.game)
  /** Ritardo di ogni carta mentre si distribuisce, in millisecondi. */
  let delays = $state.raw(new Map<CardId, number>())
  /** Il tavolo si sta muovendo da solo: non si tocca. */
  let busy = $state(false)
  let lifted = $state.raw(new Set<CardId>())
  let dragged = $state.raw(new Set<CardId>())
  let refused = $state.raw(new Set<CardId>())
  let hinted = $state.raw<{ cards: Set<CardId>; x: number; y: number } | null>(null)
  let message = $state('')
  let sheet = $state<'nuova' | 'vinta' | null>(null)
  let celebrating = $state(false)
  let record = $state(false)
  /** La strada trovata dall'ultimo suggerimento: finche' la si segue non serve cercarne un'altra. */
  let plan: readonly Move[] = []
  let chosen = $state<Draw>(found.draw)

  // ---- Dove sta ogni carta ----
  let board = $state<HTMLElement>()
  let width = $state(0)
  let height = $state(0)
  const size = $derived.by(() => {
    const gap = Math.max(4, width * 0.014)
    const w = Math.max(0, Math.min((width - 6 * gap) / 7, height * 0.16))
    return { w, h: w * 1.4, step: w + gap, left: (width - 7 * w - 6 * gap) / 2 }
  })
  const columnX = (i: number) => size.left + i * size.step
  const columnY = $derived(size.h * 1.18)

  /** Quanto spunta ogni carta: si stringe quando la colonna non ci starebbe in altezza. */
  function fan(cards: number, down: number) {
    const closed = size.h * 0.15
    const open = size.h * 0.38
    const needed = down * closed + Math.max(0, cards - down - 1) * open
    const squeeze = Math.min(1, (height - columnY - size.h) / (needed || 1))
    return { closed: closed * squeeze, open: open * squeeze }
  }

  /** Il punto dove cadrebbe la prossima carta di un mucchio. */
  function landing(pile: number): { x: number; y: number } {
    if (pile === STOCK) return { x: columnX(0), y: 0 }
    if (pile === WASTE) return { x: columnX(1), y: 0 }
    if (pile >= FOUNDATION) return { x: columnX(3 + pile - FOUNDATION), y: 0 }
    const { cards, down } = table!.columns[pile]!
    const { closed, open } = fan(cards.length + 1, down)
    return { x: columnX(pile), y: columnY + down * closed + (cards.length - down) * open }
  }

  const places = $derived.by(() => {
    const at: Place[] = DECK.map((_, z) => ({ x: columnX(0), y: 0, z, down: true, buried: z < 50 }))
    if (gathered || !table) return at
    table.stock.forEach((c, i, all) => { at[c] = { x: columnX(0), y: 0, z: i, down: true, buried: i < all.length - 2 } })
    const shown = table.draw === 3 ? Math.min(3, table.waste.length) : 1
    table.waste.forEach((c, i, all) => {
      const fanned = Math.max(0, i - (all.length - shown))
      at[c] = { x: columnX(1) + fanned * size.w * 0.42, y: 0, z: i, down: false, buried: i < all.length - shown - 1 }
    })
    table.up.forEach((count, suit) => {
      for (let r = 0; r < count; r++) at[suit * 13 + r] = { x: columnX(3 + suit), y: 0, z: r, down: false, buried: r < count - 2 }
    })
    table.columns.forEach(({ cards, down }, i) => {
      const { closed, open } = fan(cards.length, down)
      cards.forEach((c, n) => {
        const y = columnY + Math.min(n, down) * closed + Math.max(0, n - down) * open
        at[c] = { x: columnX(i), y, z: n, down: n < down, buried: false }
      })
    })
    return at
  })

  // ---- Giocare ----
  let alive = true
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

  function update(change: Partial<SavedSolitaire>): void {
    const before = places
    saved = { ...saved, ...change }
    app.saveFailed = !saveSolitaire(saved)
    raise(DECK.filter((c) => places[c]!.x !== before[c]!.x || places[c]!.y !== before[c]!.y))
  }

  /** Le carte in viaggio passano sopra a tutte le altre. */
  let landingTimer: ReturnType<typeof setTimeout>
  function raise(cards: CardId[], ms = 330): void {
    lifted = new Set(cards)
    clearTimeout(landingTimer)
    landingTimer = setTimeout(() => { lifted = new Set() }, ms)
  }

  const keepTime = () => {
    if (saved.game && saved.game.seconds !== seconds) update({ game: { ...saved.game, seconds } })
  }

  function make(move: Move): void {
    const game = saved.game!
    const next: Game = { ...game, moves: [...game.moves, move], seconds, counted: true }
    let tally = saved.tallies[game.draw]
    if (!game.counted) tally = began(tally)
    const victory = isWon(play(table!, move))
    if (victory) {
      record = tally.bestSeconds !== null && seconds < tally.bestSeconds
      tally = won(tally, seconds)
    }
    plan = plan[0]?.join() === move.join() ? plan.slice(1) : []
    message = ''
    hinted = null
    update({ game: next, tallies: { ...saved.tallies, [game.draw]: tally } })
    if (victory) void celebrate()
  }

  function undo(): void {
    plan = []
    message = ''
    hinted = null
    update({ game: { ...saved.game!, moves: saved.game!.moves.slice(0, -1), seconds } })
  }

  async function newGame(draw: Draw): Promise<void> {
    if (busy) return
    busy = true
    sheet = null
    const old = saved.game
    if (table && old?.counted && !isWon(table)) {
      update({ tallies: { ...saved.tallies, [old.draw]: abandoned(saved.tallies[old.draw]) } })
    }
    celebrating = false
    gathered = true
    raise([...DECK], 400)
    await wait(old ? 420 : 60)
    await deal({ deal: winnableDeal(draw), draw, moves: [], seconds: 0, counted: false })
  }

  async function restart(): Promise<void> {
    if (busy) return
    busy = true
    sheet = null
    gathered = true
    raise([...DECK], 400)
    await wait(420)
    await deal({ ...saved.game!, moves: [], seconds })
  }

  async function deal(game: Game): Promise<void> {
    if (!alive) return
    plan = []
    message = ''
    seconds = game.seconds
    update({ game, draw: game.draw })
    // Un attimo col mazzo fermo, cosi' il browser disegna la partenza prima dell'arrivo.
    await tick()
    await wait(40)
    const order = Array.from({ length: 7 }, (_, row) => table!.columns.slice(row).map((c) => c.cards[row]!)).flat()
    delays = new Map(order.map((c, i) => [c, i * 38]))
    raise(order, order.length * 38 + 400)
    gathered = false
    await wait(order.length * 38 + 400)
    delays = new Map()
    busy = false
  }

  async function finish(): Promise<void> {
    busy = true
    while (alive && !isWon(table!)) {
      make(finishingMove(table!))
      await wait(95)
    }
  }

  async function celebrate(): Promise<void> {
    busy = true
    await wait(500)
    if (alive) celebrating = true
  }
  function showResult(): void {
    if (sheet) return
    busy = false
    sheet = 'vinta'
  }

  let messageTimer: ReturnType<typeof setTimeout>
  function hint(): void {
    if (!plan.length) plan = solve(table!, 20000) ?? []
    const move = plan[0]
    clearTimeout(messageTimer)
    if (!move) {
      message = 'Da qui non trovo una strada per vincere. Prova ad annullare qualche mossa.'
      messageTimer = setTimeout(() => { message = '' }, 5000)
      return
    }
    const [from, to, count] = move
    const cards = from === STOCK ? table!.stock.slice(-table!.draw) : lift(table!, from, count)
    const target = landing(to)
    const first = cards[0] === undefined ? landing(WASTE) : places[cards[0]]!
    const mine = { cards: new Set(cards), x: target.x - first.x, y: target.y - first.y }
    hinted = mine
    messageTimer = setTimeout(() => { if (hinted === mine) hinted = null }, 1700)
  }

  // ---- Dita, mouse e tastiera ----
  let press: { from: number; cards: readonly CardId[]; x: number; y: number } | null = null

  function locate(card: CardId): { from: number; count: number } | null {
    if (table!.stock.includes(card)) return { from: STOCK, count: 0 }
    if (table!.waste.at(-1) === card) return { from: WASTE, count: 1 }
    if (table!.up[suitIndex(card)] === rank(card) + 1) return { from: FOUNDATION + suitIndex(card), count: 1 }
    for (const [from, { cards, down }] of table!.columns.entries()) {
      const i = cards.indexOf(card)
      if (i >= down) return { from, count: cards.length - i }
    }
    return null
  }

  /** Conta dove la carta arriva, non dove si vede ora: cosi' si puo' giocare veloci, mentre e' ancora in volo. */
  function under(e: PointerEvent): { from: number; count: number } | null {
    const box = board!.getBoundingClientRect()
    const [x, y] = [e.clientX - box.left, e.clientY - box.top]
    const inside = (p: { x: number; y: number }) => x >= p.x && x <= p.x + size.w && y >= p.y && y <= p.y + size.h
    if (inside(landing(STOCK))) return { from: STOCK, count: 0 }
    const card = DECK.filter((c) => !places[c]!.buried && inside(places[c]!)).sort((a, b) => places[b]!.z - places[a]!.z)[0]
    return card === undefined ? null : locate(card)
  }

  function tap(from: number, count: number): void {
    if (from === STOCK) {
      if (table!.stock.length || table!.waste.length) make(DRAW)
      return
    }
    const move = bestMove(table!, from, count)
    if (move) return make(move)
    const cards = new Set(lift(table!, from, count))
    refused = cards
    setTimeout(() => { if (refused === cards) refused = new Set() }, 320)
  }

  function onpointerdown(e: PointerEvent): void {
    if (busy || !table || press || !e.isPrimary || e.button !== 0) return
    const place = under(e)
    if (!place) return
    press = { from: place.from, cards: place.from === STOCK ? [] : lift(table, place.from, place.count), x: e.clientX, y: e.clientY }
    board!.setPointerCapture(e.pointerId)
  }

  function onpointermove(e: PointerEvent): void {
    if (!press?.cards.length || !e.isPrimary) return
    const [dx, dy] = [e.clientX - press.x, e.clientY - press.y]
    if (!dragged.size && Math.hypot(dx, dy) < 7) return
    // Direttamente sul CSS: trascinare non fa ricalcolare niente altro.
    board!.style.setProperty('--dx', `${dx}px`)
    board!.style.setProperty('--dy', `${dy}px`)
    if (!dragged.size) { hinted = null; dragged = new Set(press.cards) }
  }

  function onpointerup(e: PointerEvent): void {
    if (!press || !e.isPrimary) return
    const { from, cards, x, y } = press
    press = null
    if (!dragged.size) return tap(from, cards.length)
    const to = dropTarget(from, cards, e.clientX - x, e.clientY - y)
    raise([...cards])
    dragged = new Set()
    if (to !== null) make([from, to, cards.length])
  }

  function onpointercancel(): void {
    press = null
    raise([...dragged])
    dragged = new Set()
  }

  /** Il mucchio valido piu' coperto dalla carta: non serve essere precisi. */
  function dropTarget(from: number, cards: readonly CardId[], dx: number, dy: number): number | null {
    const [cx, cy] = [places[cards[0]!]!.x + dx, places[cards[0]!]!.y + dy]
    let best: number | null = null
    let most = 0
    for (let to = 0; to < WASTE; to++) {
      if (to === from || !fits(table!, cards, to)) continue
      const spot = landing(to)
      // Un asso si puo' lasciare su uno qualunque dei quattro posti in cima.
      const [left, right] = to < FOUNDATION ? [spot.x, spot.x + size.w] : [columnX(3), columnX(6) + size.w]
      const top = to < FOUNDATION ? columnY : 0
      const wide = Math.min(cx + size.w, right) - Math.max(cx, left)
      const tall = Math.min(cy + size.h, spot.y + size.h) - Math.max(cy, top)
      if (wide > 0 && tall > 0 && wide * tall > most) { most = wide * tall; best = to }
    }
    return best
  }

  /** I clic veri li gestiscono i puntatori: qui arrivano solo Invio, spazio e lettori di schermo. */
  function onclick(e: MouseEvent): void {
    if (e.detail !== 0 || busy || !table) return
    const target = (e.target as Element).closest<HTMLElement>('[data-card], [data-stock]')
    if (!target) return
    const place = target.dataset.card === undefined ? { from: STOCK, count: 0 } : locate(Number(target.dataset.card))
    if (place) tap(place.from, place.count)
  }

  onMount(() => {
    if (!saved.game) void newGame(saved.draw)
    const timer = setInterval(() => {
      if (!document.hidden && !busy && !sheet && moves > 0 && !isWon(table!)) seconds++
    }, 1000)
    document.addEventListener('visibilitychange', keepTime)
    addEventListener('pagehide', keepTime)
    return () => {
      alive = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', keepTime)
      removeEventListener('pagehide', keepTime)
      keepTime()
    }
  })

  /** Le carte saltano su tutto lo schermo, partendo da dove sono i mucchi. */
  const party = (canvas: HTMLCanvasElement) => {
    const { left, top } = board!.getBoundingClientRect()
    const piles = [0, 1, 2, 3].map((s) => ({ x: left + columnX(3 + s), y: top }))
    return cascade(canvas, size.w, piles, showResult)
  }
</script>

{#snippet numbers(draw: Draw)}
  {const t = $derived(saved.tallies[draw])}
  <dl>
    <div><dt>Vittorie</dt><dd>{t.won} su {t.played}</dd></div>
    <div><dt>Percentuale</dt><dd>{percent(t.won, t.played)}</dd></div>
    <div><dt>Vinte di fila</dt><dd>{t.streak}</dd></div>
    <div><dt>Record di fila</dt><dd>{t.bestStreak}</dd></div>
    <div><dt>Tempo migliore</dt><dd>{t.bestSeconds === null ? '–' : clock(t.bestSeconds)}</dd></div>
  </dl>
{/snippet}

<main>
  <header>
    <button class="discreto" onclick={() => go('/')}>Inizio</button>
    <h1>Solitario</h1>
    <p><span>{plural(moves, 'mossa', 'mosse')}</span> <span class="tempo">{clock(seconds)}</span></p>
  </header>

  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div
    class={['tavolo', { vuoto: celebrating }]}
    bind:this={board}
    bind:clientWidth={width}
    bind:clientHeight={height}
    style:--w="{size.w}px"
    {onpointerdown}
    {onpointermove}
    {onpointerup}
    {onpointercancel}
    {onclick}
  >
    {#if width}
      <button
        class={['posto', 'mazzo', { invito: hinted && !hinted.cards.size }]}
        style:translate="{columnX(0)}px 0"
        data-stock
        disabled={!table?.waste.length || table.stock.length > 0}
        aria-label="Rigira gli scarti"
      ><Icon name="turn" /></button>
      {#each SUITS.slice(0, 4) as suit, i (suit.name)}
        <span class="posto" style:translate="{columnX(3 + i)}px 0"><Pip suit={{ ...suit, color: 'currentColor' }} /></span>
      {/each}
      {#each table?.columns ?? [] as _, i (i)}
        <span class="posto" style:translate="{columnX(i)}px {columnY}px"></span>
      {/each}

      {#each DECK as card (card)}
        {const p = $derived(places[card]!)}
        {const isHinted = $derived(hinted?.cards.has(card))}
        <button
          class={['carta', { presa: dragged.has(card), rifiutata: refused.has(card), suggerita: isHinted }]}
          style:transform="translate3d({p.x}px, {p.y}px, 0)"
          style:z-index={p.z + (lifted.has(card) ? 100 : 0) + (dragged.has(card) || isHinted ? 200 : 0)}
          style:visibility={p.buried && !lifted.has(card) ? 'hidden' : null}
          style:--attesa="{delays.get(card) ?? 0}ms"
          style:--hx={isHinted ? `${hinted!.x * 0.4}px` : null}
          style:--hy={isHinted ? `${hinted!.y * 0.4}px` : null}
          data-card={card}
          tabindex={p.down && !table?.stock.includes(card) ? -1 : 0}
          aria-label={p.down ? 'Carta coperta' : cardName(card)}
        ><PlayingCard {card} faceDown={p.down} /></button>
      {/each}
    {/if}

    {#if message}<p class="messaggio" role="status" transition:fade={{ duration: 150 }}>{message}</p>{/if}
  </div>

  <div class="barra">
    <button disabled={busy || !moves} onclick={undo}><Icon name="undo" />Annulla</button>
    {#if table && !busy && canFinish(table)}
      <button class="completa" onclick={finish}><Icon name="finish" />Completa</button>
    {:else}
      <button disabled={busy || !table} onclick={hint}><Icon name="hint" />Aiuto</button>
    {/if}
    <button disabled={busy} onclick={() => { chosen = saved.draw; sheet = 'nuova' }}><Icon name="add" />Nuova</button>
  </div>
</main>

{#if celebrating}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <canvas {@attach party} onclick={showResult}></canvas>
{/if}

{#if sheet === 'nuova'}
  <Sheet label="Nuova partita" onclose={() => (sheet = null)}>
    <h2>Nuova partita</h2>
    <fieldset>
      <legend>Quante carte peschi alla volta</legend>
      {#each [[1, 'Una', 'Più tranquilla'], [3, 'Tre', 'Più difficile']] as const as [value, name, note] (value)}
        <label><input type="radio" name="pesca" {value} bind:group={chosen} /><strong>{name}</strong><span>{note}</span></label>
      {/each}
    </fieldset>
    {@render numbers(chosen)}
    <button class="principale" onclick={() => newGame(chosen)}>Distribuisci</button>
    <p class="nota">
      Ogni partita distribuita si può vincere.
      {#if saved.game?.counted}Quella che lasci conta come persa.{/if}
    </p>
    {#if moves}<button class="discreto" onclick={restart}>Ricomincia questa dall'inizio</button>{/if}
  </Sheet>
{:else if sheet === 'vinta'}
  <Sheet label="Hai vinto" onclose={() => newGame(saved.draw)}>
    <h2>Hai vinto!</h2>
    <p>In {clock(seconds)}, con {plural(moves, 'mossa', 'mosse')}.{#if record}{' '}<strong>È il tuo tempo migliore.</strong>{/if}</p>
    {@render numbers(saved.game!.draw)}
    <button class="principale" onclick={() => newGame(saved.draw)}>Nuova partita</button>
    <button class="discreto" onclick={() => go('/')}>Torna all'inizio</button>
  </Sheet>
{/if}

<style>
  main {
    display: flex;
    flex-direction: column;
    height: 100dvh;
    padding: env(safe-area-inset-top) var(--bordo) env(safe-area-inset-bottom);
  }
  header { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; min-height: 3rem; }
  header .discreto { margin-left: -0.5rem; }
  h1 { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  header p { color: var(--su-panno-tenue); }
  .tempo { display: inline-block; min-width: 3.2rem; color: var(--su-panno); font-weight: 700; text-align: right; }

  .tavolo {
    --giro: 0.34s;
    position: relative;
    flex: 1;
    min-height: 0;
    margin: 0.25rem calc(6px - var(--bordo)) 0.5rem;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .vuoto .carta { opacity: 0; }

  .posto, .carta { position: absolute; left: 0; top: 0; width: var(--w); }
  .posto {
    display: grid;
    place-items: center;
    height: calc(var(--w) * 1.4);
    border: 1.5px solid rgb(246 240 220 / 0.24);
    border-radius: calc(var(--w) * 0.09);
    background: rgb(8 48 31 / 0.28);
    color: rgb(246 240 220 / 0.26);
    font-size: calc(var(--w) * 0.5);
  }
  .mazzo { color: var(--su-panno); }
  .mazzo:disabled { color: transparent; }
  .invito { animation: invito 0.8s 2 ease-in-out; }
  @keyframes invito { 50% { border-color: var(--ottone); color: var(--ottone); } }

  .carta {
    touch-action: none;
    border-radius: calc(var(--w) * 0.09);
    transition: transform 0.28s cubic-bezier(0.25, 0.8, 0.35, 1) var(--attesa), translate 0.28s cubic-bezier(0.25, 0.8, 0.35, 1), scale 0.15s;
  }
  /* L'ombra piena di Card.svelte, ripetuta 52 volte in scala ridotta, sporcherebbe tutto. */
  .carta :global(.lato) { box-shadow: 0 0 0 1px rgb(0 0 0 / 0.2), 0 1px 3px rgb(0 20 10 / 0.35); }
  .presa { translate: var(--dx) var(--dy); scale: 1.05; transition: scale 0.15s; }
  .presa :global(.lato) { box-shadow: 0 0 0 1px rgb(0 0 0 / 0.2), 0 0.6rem 1.1rem rgb(0 20 10 / 0.45); }
  .rifiutata { animation: rifiuta 0.3s; }
  @keyframes rifiuta { 20%, 60% { translate: -4px; } 40%, 80% { translate: 4px; } }
  .suggerita { animation: suggerisci 0.8s 2 ease-in-out; }
  .suggerita :global(.lato) { box-shadow: 0 0 0 3px var(--ottone), 0 0.4rem 0.9rem rgb(0 20 10 / 0.45); }
  @keyframes suggerisci { 50% { translate: var(--hx) var(--hy); } }

  .messaggio {
    position: absolute;
    left: 50%;
    bottom: 0.5rem;
    z-index: 500;
    width: max-content;
    max-width: calc(100% - 1rem);
    translate: -50%;
    padding: 0.6rem 1rem;
    border-radius: 0.75rem;
    background: var(--foglio);
    color: var(--inchiostro);
    font-weight: 500;
    text-align: center;
    pointer-events: none;
  }
  .completa { color: var(--ottone); }

  canvas { position: fixed; inset: 0; z-index: 10; width: 100%; height: 100%; }

  h2 { font-size: 1.6rem; }
  fieldset { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; margin: 0.75rem 0 0; padding: 0; border: 0; }
  legend { padding: 0; margin-bottom: 0.4rem; }
  label {
    display: grid;
    padding: 0.7rem 0.9rem;
    border: 2px solid rgb(22 38 31 / 0.25);
    border-radius: 0.75rem;
    cursor: pointer;
  }
  label strong { font: 650 1.35rem/1.1 var(--indice); }
  label span { color: var(--inchiostro-tenue); font-size: 1rem; }
  label:has(:checked) { border-color: var(--panno); background: var(--carta); }
  label:has(:focus-visible) { outline: 3px solid var(--ottone); outline-offset: 2px; }
  label input { position: absolute; opacity: 0; }

  dl { margin: 1rem 0 1.25rem; }
  dl div { display: flex; justify-content: space-between; padding: 0.3rem 0; }
  dl div + div { border-top: 1px solid rgb(22 38 31 / 0.14); }
  dd { margin: 0; font-weight: 700; }
  .nota { margin-top: 0.8rem; color: var(--inchiostro-tenue); font-size: 1rem; text-align: center; }
  .principale + .discreto, .nota + .discreto { display: block; margin: 0.6rem auto 0; font-weight: 500; }
</style>
