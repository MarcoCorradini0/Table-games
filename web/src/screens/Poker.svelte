<script lang="ts">
  import { onMount } from 'svelte'
  import { cubicIn, cubicOut } from 'svelte/easing'
  import { prefersReducedMotion } from 'svelte/motion'
  import { app, go } from '../store.svelte'
  import { decide, viewOf, type Style } from '../game/bot'
  import { shuffled, type CardId } from '../game/cards'
  import {
    act, advance, blinds, countHand, finished, handsToRise, isAlive, isOver, isShowdown, missed, nextHand, options, potOf, sitDown,
    whatIf, type Action, type Played,
  } from '../game/holdem'
  import { bestFive, describe, score } from '../game/poker'
  import { loadPoker, savePoker, type SavedPoker } from '../storage'
  import Back from '../ui/Back.svelte'
  import Choice from '../ui/Choice.svelte'
  import ConfirmSheet from '../ui/ConfirmSheet.svelte'
  import { confetti } from '../ui/confetti'
  import { chips, plural } from '../ui/format'
  import Icon from '../ui/Icon.svelte'
  import Numbers from '../ui/Numbers.svelte'
  import { handRows, tournamentRows } from '../ui/numbers'
  import PlayingCard from '../ui/PlayingCard.svelte'
  import PokerRanks from '../ui/PokerRanks.svelte'
  import Sheet from '../ui/Sheet.svelte'

  /** Ognuno ha il suo modo di giocare: conoscerli aiuta. */
  const RIVALS: { name: string; style: Style }[] = [
    { name: 'Pina', style: { loose: 0.8, bold: 0.95 } },
    { name: 'Gino', style: { loose: 1.2, bold: 1.3 } },
    { name: 'Ugo', style: { loose: 1, bold: 1 } },
    { name: 'Rosa', style: { loose: 1.12, bold: 0.9 } },
    { name: 'Dino', style: { loose: 0.9, bold: 1.2 } },
  ]

  const found = loadPoker()
  let saved = $state.raw<SavedPoker>(found)
  let rivals = $state(found.rivals)
  let stack = $state(found.stack)
  const table = $derived(saved.table)
  let sheet = $state<'regole' | 'lascia' | null>(null)
  /** Le puntate stanno scivolando nel piatto. */
  let collecting = $state(false)
  /** Quante carte in tavola sono già girate. */
  let turned = $state(found.table?.result ? 5 : (found.table?.board.length ?? 0))
  /** Si mostra il risultato: un attimo dopo che la mano è finita, per godersi le carte. */
  let settled = $state(Boolean(found.table?.result))
  let thinking = $state<number | null>(null)
  /** Chi ha lasciato può guardare il resto della mano più in fretta. */
  let fast = $state(false)
  let raising = $state(false)
  let wanted = $state(0)

  const over = $derived(table !== null && isOver(table))
  const me = $derived(table?.seats[0])
  const myTurn = $derived(table?.turn === 0 && !over)
  /** Si sceglie quando tutte le carte in tavola sono girate. */
  const can = $derived(table && myTurn && turned >= table.board.length ? options(table) : null)
  const pot = $derived(table ? potOf(table) : 0)
  const showdown = $derived(table !== null && isShowdown(table))
  /** Chi lascia vede uscire anche le carte che mancavano. */
  const board = $derived(table ? [...table.board, ...(me!.folded ? missed(table) : [])] : [])
  const isIn = (i: number) => isAlive(table!.seats[i]!) && !table!.seats[i]!.folded

  function update(change: Partial<SavedPoker>): void {
    saved = { ...saved, ...change }
    app.saveFailed = !savePoker(saved)
  }

  // ---- La mano va avanti da sola finché non tocca a me ----
  let run = 0
  const wait = (ms: number) => new Promise((done) => setTimeout(done, fast ? ms * 0.3 : ms))
  /** Il tempo di leggere cos'è appena successo, prima che succeda altro. */
  const READ = 600

  async function keepGoing(pause = 0): Promise<void> {
    const mine = ++run
    const stopped = () => mine !== run
    await wait(pause)
    while (!stopped() && saved.table && !saved.table.result && saved.table.turn !== 0) {
      const t = saved.table
      if (t.turn === null) {
        await wait(300)
        if (stopped()) return
        collecting = t.seats.some((s) => s.bet > 0)
        await wait(collecting ? 540 : 0)
        if (stopped()) return
        const after = advance(t)
        update({ table: after, ...(after.result ? { tally: countHand(saved.tally, after) } : {}) })
        collecting = false
        await turnBoard(stopped)
        if (!stopped() && isShowdown(after) && !after.result) await wait(1300)
      } else {
        thinking = t.turn
        const action = decide(viewOf(t, t.turn), saved.styles[t.turn - 1]!)
        await wait(action.type === 'fold' ? 700 : 850 + Math.random() * 550)
        if (stopped()) return
        thinking = null
        update({ table: act(t, action) })
        await wait(READ)
      }
    }
    if (stopped() || !saved.table?.result) return
    if (turned < board.length) await wait(READ)
    await turnBoard(stopped)
    await wait(saved.table.result.shown ? 1300 : READ)
    if (stopped()) return
    settled = true
    fast = false
  }

  async function turnBoard(stopped: () => boolean): Promise<void> {
    while (!stopped() && turned < board.length) {
      await wait(turned < 3 ? 280 : 560)
      if (!stopped()) turned++
    }
  }

  function play(action: Action): void {
    if (!myTurn) return
    raising = false
    update({ table: act(table!, action) })
    void keepGoing(READ)
  }

  function sit(): void {
    const chosen = RIVALS.map((r) => ({ r, at: Math.random() })).sort((a, b) => a.at - b.at).slice(0, rivals).map(({ r }) => r)
    fresh({
      rivals, stack, styles: chosen.map((r) => r.style),
      table: sitDown(['Tu', ...chosen.map((r) => r.name)], shuffled(), Math.floor(Math.random() * (rivals + 1)), stack),
    })
  }

  function next(): void {
    const t = nextHand(table!, shuffled())
    fresh({ table: t, ...(isOver(t) ? { tally: finished(saved.tally, t.seats[0]!.place === 1) } : {}) })
  }

  function fresh(change: Partial<SavedPoker>): void {
    settled = false
    fast = false
    turned = 0
    update(change)
    // Prima si finisce di distribuire.
    if (!over) void keepGoing(prefersReducedMotion.current ? 0 : table!.seats.filter(isAlive).length * 2 * DEAL + 600)
  }

  function leave(): void {
    run++
    sheet = null
    thinking = null
    update({ table: null, tally: finished(saved.tally, false) })
  }

  onMount(() => {
    if (table && !table.result && !over) void keepGoing()
    return () => { run++ }
  })

  /** Tra una carta e l'altra, mentre si distribuisce. */
  const DEAL = 105

  // ---- Quanto puntare ----
  const step = $derived(table ? blinds(table.hand)[0] : 1)
  /** Lo scivolo va di uno in uno: qui si arrotonda, e in fondo è sempre "tutto". */
  const rounded = (value: number) => (value >= can!.max - step / 2 ? can!.max : Math.max(can!.min, Math.round(value / step) * step))
  const amount = $derived(can ? rounded(wanted) : 0)
  const presets = $derived.by(() => {
    if (!can || !table) return []
    const part = (f: number) => table.toMatch + (pot + can.call) * f
    return ([['Minimo', can.min], ['Mezzo piatto', part(0.5)], ['Piatto', part(1)], ['Tutto', can.max]] as const)
      .map(([name, value]) => ({ name, value: rounded(value) }))
  })
  function openRaise(): void {
    wanted = Math.min(can!.max, Math.max(can!.min, table!.toMatch + (pot + can!.call) * 0.6))
    raising = true
  }

  // ---- Dove sta ogni cosa ----
  let width = $state(0)
  let height = $state(0)

  const layout = $derived.by(() => {
    const n = (table?.seats.length ?? 1) - 1
    const top = 60
    const row = Math.min(140, Math.max(88, height * 0.21))
    const half = Math.max(46, width * 0.15)
    const [left, center, right] = [half, width / 2, width - half]
    const spots = n === 1 ? [[center, top]]
      : n === 3 ? [[left, top + row * 0.62], [center, top], [right, top + row * 0.62]]
      : [[left, top + row], [left, top], [center, top], [right, top], [right, top + row]]
    const myCard = Math.min(width * 0.2, height * 0.155, 92)
    const myTop = height - myCard * 1.4 - 4
    const lowest = Math.max(...spots.map((s) => s[1]!), top) + 42
    const room = myTop - 34 - lowest
    const boardCard = Math.min(width * 0.155, room * 0.62, 80)
    const boardTop = lowest + (room - boardCard * 1.4) / 2 + (n === 5 ? 4 : 12)
    return { spots, center, myCard, myTop, boardCard, boardTop, pot: { x: center, y: boardTop - 20 } }
  })
  const spot = (seat: number) => (seat === 0 ? { x: layout.center, y: layout.myTop - 16 } : { x: layout.spots[seat - 1]![0]!, y: layout.spots[seat - 1]![1]! })

  /** Le carte che hanno vinto: alla fine le altre si spengono. */
  const winning = $derived.by(() => {
    const t = table
    if (!t?.result?.shown || !settled) return null
    return new Set(t.result.pots.flatMap((p) => p.winners).flatMap((i) => bestFive([...t.seats[i]!.cards, ...t.board])))
  })

  interface Laid { card: CardId; x: number; y: number; w: number; tilt: number; down: boolean; order: number; /** Di chi ha lasciato, o mai uscita davvero. */ out?: boolean }
  const laid = $derived.by(() => {
    const t = table
    if (!t || over) return []
    const cards: Laid[] = []
    const n = t.seats.length
    t.seats.forEach((s, i) => {
      // Le mie restano davanti anche se lascio: si vede cosa sarebbe venuto.
      if (!isIn(i) && (i || !isAlive(s))) return
      const order = (i - t.dealer - 1 + n) % n
      const open = i === 0 || showdown
      const w = i === 0 ? layout.myCard : showdown ? 44 : 33
      const { x, y } = spot(i)
      s.cards.forEach((card, k) => {
        const side = k ? 1 : -1
        cards.push({
          card, w, down: !open, out: s.folded, order: order + k * n, tilt: side * (i === 0 ? 4 : 6),
          x: x - w / 2 + side * w * (i === 0 ? 0.53 : showdown ? 0.5 : 0.34),
          y: i === 0 ? layout.myTop : Math.max(2, y - 14 - w * 1.4 + (showdown ? 10 : 6)),
        })
      })
    })
    const gap = layout.boardCard * 0.1
    board.forEach((card, i) => {
      cards.push({ card, w: layout.boardCard, down: i >= turned, out: i >= t.board.length, order: 0, tilt: 0, x: layout.center + (i - 2) * (layout.boardCard + gap) - layout.boardCard / 2, y: layout.boardTop })
    })
    return cards
  })

  /** Le carte arrivano dal centro del tavolo e, se si lasciano, tornano lì. */
  function slide(_: Element, { from, delay = 0, leaving = false }: { from: Laid; delay?: number; leaving?: boolean }) {
    const [dx, dy] = [layout.center - from.x - from.w / 2, layout.pot.y - from.y]
    return {
      delay: prefersReducedMotion.current ? 0 : delay,
      duration: prefersReducedMotion.current ? 0 : 380,
      easing: leaving ? cubicIn : cubicOut,
      css: (t: number, u: number) => `translate: ${dx * u}px ${dy * u}px; opacity: ${Math.min(1, t * 2.5)}`,
    }
  }

  // ---- Parole ----
  const name = (i: number) => table!.seats[i]!.name
  const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

  /** L'etichetta sotto a ogni posto: l'ultima cosa che ha fatto in questo giro. */
  function tag(i: number): string {
    const t = table!
    const s = t.seats[i]!
    if (t.result) return settled && t.result.won[i]! > 0 && t.result.pots.some((p) => p.winners.includes(i)) ? `+${chips(t.result.won[i]!)}` : ''
    if (s.folded) return i ? 'Lascia' : ''
    const last = t.log.filter((p) => p.seat === i && p.street === t.street).at(-1)
    if (s.chips === 0) return s.bet ? `Tutto ${chips(s.bet)}` : 'Tutto'
    if (!last) return s.bet ? `Buio ${chips(s.bet)}` : ''
    if (last.kind === 'check') return 'Check'
    if (last.kind === 'call') return `Vede ${chips(s.bet)}`
    return `${opens(last) ? 'Punta' : 'Rilancia'} ${chips(s.bet)}`
  }
  /** Il primo a mettere fiches in un giro punta, gli altri rilanciano. */
  const opens = (p: Played) => p.street > 0 && table!.log.find((q) => q.street === p.street && q.kind === 'raise') === p

  /** L'ultima cosa successa al tavolo, detta per intero: chi e che cosa. */
  const news = $derived.by(() => {
    const t = table
    if (!t || t.result) return board.length > (t?.board.length ?? 5) ? 'Le carte che mancavano' : ''
    const last = t.log.at(-1)
    if (!last || last.street < t.street) return ['', 'Flop: le prime tre carte', 'Turn: la quarta carta', "River: l'ultima carta"][t.street]!
    if (last.seat === 0) return ''
    const who = name(last.seat)
    if (last.kind === 'fold') return `${who} lascia`
    if (last.allIn) return `${who} mette tutto: ${chips(last.amount)}`
    if (last.kind === 'check') return `${who} fa check`
    if (last.kind === 'call') return `${who} vede ${chips(last.amount)}`
    return `${who} ${opens(last) ? 'punta' : 'rilancia a'} ${chips(last.amount)}`
  })

  const myHand = $derived.by(() => {
    if (!table || !me?.cards.length) return ''
    const known = [...me.cards, ...board.slice(0, turned)]
    if (known.length >= 5) return capital(describe(score(known)))
    return me.cards[0]! % 13 === me.cards[1]! % 13 ? capital(describe(score(me.cards))) : ''
  })

  const outcome = $derived.by(() => {
    const t = table
    if (!t?.result) return []
    const lines = t.result.pots.map(({ amount, winners }) => {
      const how = t.result!.shown ? ` con ${describe(score([...t.seats[winners[0]!]!.cards, ...t.board]))}` : ''
      const mine = winners.includes(0)
      if (winners.length === 1) return `${mine ? 'Vinci' : `Vince ${name(winners[0]!)}:`} ${chips(amount)}${how}`
      const list = winners.map(name)
      return `${list.slice(0, -1).join(', ')} e ${list.at(-1)} ${mine ? 'vi dividete' : 'si dividono'} ${chips(amount)}${how}`
    })
    if (!me!.folded) return lines
    const { value, end } = whatIf(t, 0)
    const then = end && { win: ': avresti vinto', tie: ': avreste diviso', lose: ': avresti perso' }[end]
    return [...lines, `Tu avresti avuto ${describe(value)}${then ?? ''}`]
  })

  const status = $derived.by(() => {
    if (!table) return ''
    if (can) return can.call ? `Tocca a te: ${chips(can.call)} per vedere` : 'Tocca a te'
    if (thinking !== null) return `Tocca a ${name(thinking)}`
    if (table.hand > 1 && handsToRise(table.hand) === 8 && !table.log.length) return `I bui salgono a ${blinds(table.hand).map(chips).join(' e ')}`
    return showdown ? 'Si scoprono le carte' : ''
  })
</script>

{#snippet said()}
  <div class="stato" role="status">
    <p>{news}</p>
    <p class={{ tocca: can }}>{status}</p>
  </div>
{/snippet}

<main>
  <header>
    <Back />
    <h1>Poker</h1>
    {#if table && !over}<p>Mano {table.hand}<span>Bui {blinds(table.hand).map(chips).join('/')}</span></p>{/if}
    <button class="discreto" onclick={() => (sheet = 'regole')}><Icon name="rules" />Regole</button>
  </header>

  <div class="tavolo" bind:clientWidth={width} bind:clientHeight={height}>
    <div class="panno" style:bottom="{height ? layout.myCard * 0.7 : 0}px"></div>
    {#if table && !over && width}
      {#if pot && !settled}
        <p class="piatto" style:left="{layout.pot.x}px" style:top="{layout.pot.y}px"><span class="fiche"></span>Piatto {chips(pot)}</p>
      {/if}

      {#each table.seats as s, i (i)}
        {#if i > 0 && isAlive(s)}
          <div
            class={['posto', { passato: s.folded, attivo: table.turn === i, vince: settled && table.result?.pots.some((p) => p.winners.includes(i)) }]}
            style:left="{spot(i).x}px"
            style:top="{spot(i).y}px"
          >
            <strong>{s.name}</strong>
            <span>{chips(s.chips)}</span>
            {#if table.dealer === i}<abbr title="Mazziere">D</abbr>{/if}
          </div>
        {/if}
        {#if isAlive(s) && tag(i)}
          {const moving = $derived(collecting && s.bet > 0)}
          <p
            class={['puntata', { mosse: moving, premio: table.result, rilancio: tag(i).startsWith('Rilancia') || tag(i).startsWith('Punta') || tag(i).startsWith('Tutto'), lascia: s.folded }]}
            style:left="{moving ? layout.pot.x : spot(i).x}px"
            style:top="{moving ? layout.pot.y : spot(i).y + (i ? 31 : 0)}px"
          >{#key tag(i)}<span>{tag(i)}</span>{/key}</p>
        {/if}
      {/each}

      {#each laid as c (`${table.hand}-${c.card}`)}
        <div
          class={['carta', { spenta: winning && !winning.has(c.card), vincente: winning?.has(c.card), fuori: c.out }]}
          style:width="{c.w}px"
          style:transform="translate({c.x}px, {c.y}px) rotate({c.tilt}deg)"
          role="img"
          aria-label={c.down ? 'Carta coperta' : undefined}
          in:slide|global={{ from: c, delay: c.order * DEAL }}
          out:slide={{ from: c, leaving: true }}
        ><PlayingCard card={c.card} faceDown={c.down} /></div>
      {/each}

      <div class={['io', { tocca: can }]}>
        <strong>{chips(me!.chips)}{#if table.dealer === 0}<abbr title="Mazziere">D</abbr>{/if}</strong>
        <span>le tue fiches</span>
      </div>
      <p class="punto">{#if me!.folded}<small>{table.result ? 'Avresti avuto' : myHand ? 'Avresti' : 'Hai lasciato'}</small>{/if}{myHand}</p>
    {/if}
  </div>

  <div class="comandi">
    {#if table && !over}
      {#if settled && table.result}
        <div class="esito" role="status">{#each outcome as line, i (i)}<p>{line}</p>{/each}</div>
        <button class="principale" onclick={next}>{me!.chips ? 'Prossima mano' : 'Continua'}</button>
      {:else if can && raising}
        <div class="misure">
          {#each presets as p (p.name)}
            <button class="scelta" aria-pressed={amount === p.value} onclick={() => (wanted = p.value)}>{p.name}</button>
          {/each}
        </div>
        <input type="range" min={can.min} max={can.max} bind:value={wanted} style:--p={(amount - can.min) / (can.max - can.min || 1)} aria-label="Quanto puntare" aria-valuetext={chips(amount)} />
        <div class="mosse-mie due">
          <button class="secondario" onclick={() => (raising = false)}>Indietro</button>
          <button class="principale" onclick={() => play({ type: 'raise', to: amount })}>
            {amount === can.max ? 'Tutto' : table.toMatch ? 'Rilancia a' : 'Punta'} {chips(amount)}
          </button>
        </div>
      {:else if can}
        {@render said()}
        <div class={['mosse-mie', { due: !can.canRaise || !can.call }]}>
          {#if can.call}<button class="secondario" onclick={() => play({ type: 'fold' })}>Lascia</button>{/if}
          <button class={can.canRaise ? 'secondario' : 'principale'} onclick={() => play({ type: 'call' })}>
            {can.call === 0 ? 'Check' : can.call >= me!.chips ? 'Vedi, tutto' : `Vedi ${chips(can.call)}`}
          </button>
          {#if can.canRaise}<button class="principale" onclick={openRaise}>{table.toMatch ? 'Rilancia' : 'Punta'}</button>{/if}
        </div>
      {:else}
        {@render said()}
        {#if me!.folded}
          <button class="discreto" aria-pressed={fast} onclick={() => (fast = !fast)}><Icon name="fast" />Più veloce</button>
        {/if}
      {/if}
    {/if}
  </div>
</main>

{#if over && me!.place === 1}<canvas {@attach confetti} aria-hidden="true"></canvas>{/if}

{#if !table || over}
  <Sheet label="Nuovo torneo" onclose={() => go('/')}>
    {#if over}
      <h2>{me!.place === 1 ? 'Hai vinto il torneo!' : `Torneo finito: ${me!.place}º posto`}</h2>
      <p>{me!.place === 1 ? `Tutte le fiches sono tue, in ${plural(table!.hand, 'mano', 'mani')}.` : `Sei fuori alla mano ${table!.hand}, su ${table!.seats.length} al tavolo.`}</p>
    {:else}
      <h2>Texas Hold'em</h2>
      <p>I bui partono da 10 e 20 e crescono ogni 8 mani. Vince chi resta con tutte le fiches.</p>
    {/if}
    <Choice
      legend="Quanti avversari"
      name="avversari"
      options={[{ value: 1, title: 'Uno', note: 'Faccia a faccia' }, { value: 3, title: 'Tre', note: 'Tavolo classico' }, { value: 5, title: 'Cinque', note: 'Il più lungo' }]}
      bind:value={rivals}
    />
    <Choice
      legend="Quante fiches a testa"
      name="fiches"
      options={[{ value: 1500, title: '1500', note: 'Partita veloce' }, { value: 3000, title: '3000', note: 'Torneo classico' }, { value: 6000, title: '6000', note: 'Si gioca a lungo' }]}
      bind:value={stack}
    />
    <button class="principale" onclick={sit}>{over ? 'Rivincita' : 'Siediti al tavolo'}</button>
    <button class="discreto" onclick={() => go('/')}><Icon name="home" />Torna all'inizio</button>
    <Numbers rows={[tournamentRows(saved.tally)[0]!, ...handRows(saved.tally).filter(([name]) => name !== 'Percentuale')]} />
  </Sheet>
{/if}

{#if sheet === 'regole'}
  <Sheet label="Regole" onclose={() => (sheet = null)}>
    <PokerRanks />
    {#if table && !over}
      <p class="nota">Tra {plural(handsToRise(table.hand), 'mano', 'mani')} i bui crescono.</p>
      <button class="principale" onclick={() => (sheet = null)}>Torna al gioco</button>
      <button class="discreto" onclick={() => (sheet = 'lascia')}><Icon name="leave" />Abbandona il torneo</button>
    {/if}
  </Sheet>
{:else if sheet === 'lascia'}
  <ConfirmSheet
    title="Abbandoni il torneo?"
    text="Conta come perso e il tavolo si chiude."
    yes="Abbandona"
    no="Continua a giocare"
    onyes={leave}
    onclose={() => (sheet = null)}
  />
{/if}

<style>
  main {
    display: flex;
    flex-direction: column;
    height: 100dvh;
    padding: env(safe-area-inset-top) var(--bordo) env(safe-area-inset-bottom);
    overflow: hidden;
  }
  header { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; min-height: 3rem; }
  @media (max-width: 23rem) { header :global(.discreto svg) { display: none; } }
  header p { font-weight: 700; line-height: 1.15; text-align: center; }
  header p span { display: block; color: var(--su-panno-tenue); font-size: 1rem; font-weight: 400; }
  h1 { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

  .tavolo { position: relative; flex: 1; min-height: 0; margin-inline: calc(6px - var(--bordo)); }
  /* Il tavolo: un anello di vetro, il filo d'ottone, il panno acceso al centro. */
  .panno {
    position: absolute;
    inset: 34px 10px auto;
    border-radius: 9rem;
    border: 11px solid rgb(255 255 255 / 0.13);
    background: radial-gradient(75% 60% at 50% 45%, rgb(38 126 94 / 0.72), rgb(11 66 46 / 0.66) 78%) padding-box;
    box-shadow:
      inset 0 0 0 1.5px rgb(227 188 98 / 0.7), inset 0 0.6rem 1.8rem rgb(0 18 10 / 0.5),
      0 0 0 1px rgb(255 255 255 / 0.28), 0 -1px 0 1px rgb(255 255 255 / 0.3), 0 0.8rem 2rem rgb(0 18 10 / 0.45);
  }

  .piatto {
    position: absolute;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    translate: -50% -50%;
    font-weight: 700;
    white-space: nowrap;
  }
  .fiche {
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 50%;
    border: 0.22rem dashed var(--carta);
    background: var(--rosso);
    background-clip: border-box;
  }

  .posto {
    position: absolute;
    z-index: 3;
    display: grid;
    justify-items: center;
    width: 5.5rem;
    padding: 0.2rem 0.3rem 0.3rem;
    translate: -50% -50%;
    border-radius: 0.95rem;
    background: linear-gradient(150deg, rgb(255 255 255 / 0.2), rgb(255 255 255 / 0.05) 55%), rgb(5 40 28 / 0.62);
    box-shadow: var(--filo), 0 0.3rem 0.9rem rgb(0 18 10 / 0.4);
    -webkit-backdrop-filter: blur(7px);
    backdrop-filter: blur(7px);
    line-height: 1.15;
    transition: box-shadow 0.2s, opacity 0.3s;
  }
  .posto strong { font-size: 1rem; }
  .posto span { color: var(--su-panno-tenue); font-size: 1rem; font-weight: 500; }
  .attivo, .vince { box-shadow: inset 0 0 0 1.5px var(--ottone), 0 0 1rem rgb(227 188 98 / 0.35); }
  .attivo { animation: pensa 1.1s infinite alternate ease-in-out; }
  @keyframes pensa { to { box-shadow: inset 0 0 0 1.5px var(--ottone), 0 0 0 5px rgb(227 188 98 / 0.28), 0 0 1.4rem rgb(227 188 98 / 0.6); } }
  .passato { opacity: 0.78; }
  abbr {
    display: grid;
    place-items: center;
    width: 1.35rem;
    height: 1.35rem;
    border-radius: 50%;
    background: var(--carta);
    color: var(--inchiostro);
    font: 700 0.9rem/1 var(--testo);
    text-decoration: none;
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.5);
  }
  .posto abbr { position: absolute; right: -0.45rem; top: -0.45rem; }

  .puntata {
    position: absolute;
    z-index: 4;
    translate: -50% -50%;
    padding: 0.05rem 0.55rem;
    border-radius: 1rem;
    background: linear-gradient(#fffdf6, #e6e2d2);
    box-shadow: inset 0 1px 0 #fff, 0 0.15rem 0.5rem rgb(0 18 10 / 0.4);
    color: var(--inchiostro);
    font-size: 0.95rem;
    font-weight: 700;
    white-space: nowrap;
  }
  .puntata span { display: block; animation: compare 0.35s var(--gira); }
  .rilancio, .premio { background: linear-gradient(#f6dc9c, #dcb055); }
  .lascia { background: rgb(5 31 22 / 0.8); box-shadow: inset 0 0 0 1px var(--riga); color: var(--su-panno-tenue); }
  .mosse { opacity: 0; transition: left 0.5s cubic-bezier(0.4, 0, 0.7, 1), top 0.5s cubic-bezier(0.4, 0, 0.7, 1), opacity 0.5s 0.16s; }
  @keyframes compare { from { scale: 0.5; opacity: 0; } }

  .carta {
    --giro: 0.55s;
    position: absolute;
    left: 0;
    top: 0;
    z-index: 2;
    transition: transform 0.45s cubic-bezier(0.25, 0.8, 0.35, 1), width 0.45s, filter 0.3s, translate 0.3s;
  }
  .carta :global(.lato) { box-shadow: 0 0 0 1px rgb(0 0 0 / 0.2), 0 2px 6px rgb(0 20 10 / 0.4); }
  .spenta { filter: brightness(0.55); }
  .fuori { filter: brightness(0.68) saturate(0.7); }
  .vincente { translate: 0 -6px; }
  .vincente :global(.lato) { box-shadow: 0 0 0 2.5px var(--ottone), 0 0.4rem 0.9rem rgb(0 20 10 / 0.5); }

  .io { position: absolute; left: 0.6rem; bottom: 0.5rem; display: grid; line-height: 1.15; }
  .io strong { display: flex; align-items: center; gap: 0.35rem; font: 650 1.5rem/1.1 var(--indice); }
  .io span { color: var(--su-panno-tenue); font-size: 1rem; }
  .io.tocca strong { color: var(--ottone); }
  .punto { position: absolute; right: 0.6rem; bottom: 0.5rem; max-width: 27%; font-weight: 700; line-height: 1.15; text-align: right; }
  .punto small { display: block; color: var(--su-panno-tenue); font-size: 1rem; font-weight: 400; }

  .comandi { display: flex; flex-direction: column; justify-content: end; align-items: center; gap: 0.6rem; height: 9.5rem; padding-block: 0.4rem 0.75rem; }
  .stato { min-height: 3rem; line-height: 1.3; text-align: center; }
  .stato p:first-child { font-size: 1.2rem; font-weight: 700; }
  .stato p + p { color: var(--su-panno-tenue); }
  .stato .tocca { color: var(--ottone); font-weight: 700; }
  .stato .tocca:only-child, .stato p:empty + .tocca { font-size: 1.2rem; }
  .mosse-mie { display: grid; width: 100%; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; }
  .due { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .mosse-mie button { padding-inline: 0.25rem; font-size: 1.2rem; }
  .esito { display: grid; align-content: center; gap: 0.15rem; flex: 1; font-weight: 700; line-height: 1.2; text-align: center; text-wrap: balance; }
  .misure { display: grid; width: 100%; grid-template-columns: repeat(4, auto); gap: 0.35rem; }
  .misure .scelta { min-height: 2.1rem; padding: 0 0.25rem; border-radius: 0.8rem; font-size: 1rem; }
  input[type='range'] { width: 100%; height: 1.9rem; margin: 0; background: none; appearance: none; cursor: pointer; }
  /* I due motori dei browser vogliono regole separate: in una sola le scarterebbero entrambi. */
  input[type='range']::-webkit-slider-runnable-track {
    height: 0.5rem;
    border-radius: 1rem;
    background: linear-gradient(90deg, var(--ottone) calc(var(--p) * 100%), rgb(255 255 255 / 0.18) 0);
    box-shadow: inset 0 1px 2px rgb(0 12 7 / 0.5), 0 1px 0 var(--riga);
  }
  input[type='range']::-webkit-slider-thumb {
    width: 1.75rem;
    height: 1.75rem;
    margin-top: -0.625rem;
    appearance: none;
    border: 0.25rem dashed var(--carta);
    border-radius: 50%;
    background: var(--rosso);
    box-shadow: 0 2px 5px rgb(0 0 0 / 0.5);
  }
  input[type='range']::-moz-range-track { height: 0.5rem; border-radius: 1rem; background: rgb(255 255 255 / 0.18); }
  input[type='range']::-moz-range-progress { height: 0.5rem; border-radius: 1rem; background: var(--ottone); }
  input[type='range']::-moz-range-thumb { width: 1.25rem; height: 1.25rem; border: 0.25rem dashed var(--carta); border-radius: 50%; background: var(--rosso); }

  canvas { position: fixed; inset: 0; z-index: 10; width: 100%; height: 100%; pointer-events: none; }
  h2 { font-size: 1.6rem; }
  :global(fieldset) + .principale { margin-top: 1.1rem; }
  .nota { margin-block: 0.8rem; color: var(--su-panno-tenue); text-align: center; }
  .principale + .discreto { display: flex; margin: 0.75rem auto 0; }
</style>
