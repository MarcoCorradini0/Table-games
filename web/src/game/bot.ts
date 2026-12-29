import type { CardId } from './cards'
import { blinds, isAlive, options, potOf, type Action, type Tournament } from './holdem'
import { height, score, straightTop } from './poker'

/**
 * Gli avversari. Non barano: decide() riceve solo quello che vedrebbe una persona a quel posto.
 * 1. Da come ha puntato ogni avversario stimano quali carte può avere (e quanto spesso).
 * 2. Provano centinaia di finali possibili contro quelle carte.
 * 3. Scelgono la mossa che in media rende più fiches, contando anche quanto spesso gli altri lasciano.
 * Quando due mosse si equivalgono variano, così non si leggono come un libro.
 */
export interface Style { /** Quante mani gioca. */ loose: number; /** Quanto volentieri rilancia e bluffa. */ bold: number }

/** Il tavolo come lo vede un posto: niente carte degli altri, niente mazzo. */
export const viewOf = (t: Tournament, seat: number): Tournament => ({
  ...t, deck: [], seats: t.seats.map((s, i) => (i === seat ? s : { ...s, cards: [] })),
})

// ---- Le 1326 coppie di carte possibili ----
const PAIRS = 1326
const FIRST = new Uint8Array(PAIRS)
const SECOND = new Uint8Array(PAIRS)
for (let b = 1, i = 0; b < 52; b++) for (let a = 0; a < b; a++, i++) { FIRST[i] = a; SECOND[i] = b }
const pairIndex = (a: CardId, b: CardId) => (a < b ? (b * (b - 1)) / 2 + a : (a * (a - 1)) / 2 + b)

/** Le 169 mani di partenza dalla migliore alla peggiore: media tra quanto vincono contro una e contro tre mani a caso. */
const ORDER = 'AA KK QQ JJ TT 99 AKs AQs 88 AKo AJs ATs KQs AQo KJs 77 AJo KTs A9s KQo QJs ATo A8s KJo 66 QTs A7s JTs KTo A5s K9s A9o QJo A4s A6s A8o Q9s K8s QTo 55 A3s J9s A7o K7s K9o JTo Q8s K6s A2s T9s A5o A6o K5s Q9o A4o J8s K8o 44 Q7s T8s K4s J9o K7o K3s Q6s A3o A2o 98s Q8o J7s T9o Q5s K6o K2s K5o T7s Q4s 33 J8o 97s J6s 87s Q3s T8o K4o Q7o J5s Q2s K3o 98o Q6o T6s 96s J4s J7o Q5o 22 K2o J3s 86s 76s Q4o T7o J2s T5s 97o J6o T4s 87o 85s 95s Q3o 75s T6o T3s Q2o 65s J5o T2s J4o 96o 94s 74s 76o 86o 93s 54s 84s 64s T5o J3o 92s T4o 53s 85o 95o J2o 83s T3o 65o 73s 63s 43s 82s 75o T2o 94o 54o 52s 62s 84o 42s 93o 64o 74o 72s 92o 32s 53o 83o 63o 73o 43o 82o 52o 62o 72o 42o 32o'.split(' ')

/** Per ogni coppia di carte, che parte delle altre batte in partenza: 0 la peggiore, 1 la migliore. */
const PREFLOP = new Float32Array(PAIRS)
{
  const place = new Map(ORDER.map((name, i) => [name, i]))
  const nameOf = (a: CardId, b: CardId) => {
    const [high, low] = [height(a), height(b)].sort((x, y) => y - x) as [number, number]
    const letters = '23456789TJQKA'
    return letters[high]! + letters[low]! + (high === low ? '' : Math.floor(a / 13) === Math.floor(b / 13) ? 's' : 'o')
  }
  const order = Array.from({ length: PAIRS }, (_, i) => i)
  const at = order.map((i) => place.get(nameOf(FIRST[i]!, SECOND[i]!))!)
  order.sort((x, y) => at[y]! - at[x]!).forEach((i, n) => { PREFLOP[i] = (n + 0.5) / PAIRS })
}

/** Come PREFLOP, ma con le carte in tavola: conta il punto già fatto, più qualcosa per i progetti. */
function strengths(board: readonly CardId[]): Float32Array {
  if (!board.length) return PREFLOP
  const value = new Float64Array(PAIRS)
  const live: number[] = []
  for (let i = 0; i < PAIRS; i++) {
    if (board.includes(FIRST[i]!) || board.includes(SECOND[i]!)) continue
    value[i] = score([FIRST[i]!, SECOND[i]!, ...board])
    live.push(i)
  }
  live.sort((a, b) => value[a]! - value[b]!)
  const result = new Float32Array(PAIRS)
  for (let from = 0; from < live.length;) {
    let to = from
    while (to < live.length && value[live[to]!] === value[live[from]!]) to++
    for (let k = from; k < to; k++) result[live[k]!] = (from + to) / 2 / live.length
    from = to
  }
  if (board.length < 5) {
    const perOut = board.length === 3 ? 0.036 : 0.019
    for (const i of live) result[i]! += (1 - result[i]!) * Math.min(0.6, outs(FIRST[i]!, SECOND[i]!, board) * perOut)
  }
  return result
}

/** Quante carte completerebbero un colore o una scala. */
function outs(a: CardId, b: CardId, board: readonly CardId[]): number {
  let count = 0
  for (const suit of new Set([Math.floor(a / 13), Math.floor(b / 13)])) {
    if ([a, b, ...board].filter((c) => Math.floor(c / 13) === suit).length === 4) count += 9
  }
  let common = 0
  for (const c of board) common |= 1 << height(c)
  const mine = common | (1 << height(a)) | (1 << height(b))
  if (straightTop(mine) < 0) {
    for (let r = 0; r < 13; r++) {
      const extra = 1 << r
      if (!(mine & extra) && straightTop(mine | extra) > straightTop(common | extra)) count += 4
    }
  }
  return count
}

// ---- Che carte può avere un avversario ----
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x))
/** Una frequenza osservata, che pesa di più via via che si vedono più mani. */
const observed = (times: number, chances: number, usual: number, trust = 10) => (times + usual * trust) / (chances + trust)

/** Che parte delle mani si apre rilanciando, a seconda di quanti devono ancora parlare. */
const OPENING = [0.6, 0.62, 0.46, 0.31, 0.23, 0.18]
const opening = (behind: number, headsUp: boolean) => (headsUp ? 0.82 : OPENING[Math.min(behind, OPENING.length - 1)]!)

/** Quanto spesso mette tutto prima del flop: si impara in poche mani, ma quella di adesso non conta ancora. */
const shoving = (t: Tournament, seat: number) => {
  const { shoved, hands } = t.seats[seat]!.habits
  const now = t.log.some((p) => p.seat === seat && p.street === 0 && p.kind === 'raise' && p.allIn) ? 1 : 0
  return observed(shoved - now, hands - 1, 0.05, 3)
}

/** Che parte delle mani rilancerebbe così prima del flop. */
function raisingShare(t: Tournament, who: number, raises: number, behind: number, bigBlinds: number | null): number {
  const seat = t.seats[who]!
  const headsUp = t.seats.filter(isAlive).length === 2
  const usual = headsUp ? 0.45 : 0.2
  const habit = clamp(observed(seat.habits.raised, seat.habits.hands, usual, 8) / usual, 0.45, 4.5)
  let share = raises === 0 ? opening(behind, headsUp) * habit : raises === 1 ? 0.1 * habit ** 1.3 : 0.045 * habit ** 1.6
  if (bigBlinds !== null && bigBlinds <= 14) share = Math.max(share, (raises === 0 ? 0.32 : 0.16) * habit)
  // Mettere tutto quando si hanno tante fiches non è un'apertura come le altre.
  if (bigBlinds !== null && bigBlinds > 25) share = clamp(shoving(t, who) * 1.1, 0.05, 1)
  return clamp(share, 0.025, 1)
}

/** Il peso di ogni coppia di carte per un avversario, mossa dopo mossa. */
function rangeOf(t: Tournament, who: number, tables: Float32Array[], dead: Uint8Array): Float64Array {
  const weight = new Float64Array(PAIRS)
  for (let i = 0; i < PAIRS; i++) weight[i] = dead[FIRST[i]!] || dead[SECOND[i]!] ? 0 : 1
  const seat = t.seats[who]!
  const big = blinds(t.hand)[1]
  const headsUp = t.seats.filter(isAlive).length === 2
  const aggression = clamp(observed(seat.habits.bet, seat.habits.spoke, 0.33, 12) / 0.33, 0.4, 2.8)
  const entering = clamp(observed(seat.habits.entered, seat.habits.hands, headsUp ? 0.7 : 0.35) / (headsUp ? 0.7 : 0.35), 0.5, 2.5)

  t.log.forEach((p, n) => {
    if (p.seat !== who || p.kind === 'fold') return
    const table = tables[p.street]!
    let like: (strength: number) => number
    if (p.street === 0) {
      const raises = t.log.slice(0, n).filter((x) => x.kind === 'raise').length
      if (p.kind === 'raise') {
        const from = 1 - raisingShare(t, who, raises, p.behind, p.allIn ? p.amount / big : null)
        like = (s) => (s >= from ? 1 : 0.02 + 0.5 * Math.exp((s - from) / 0.05))
      } else if (p.kind === 'call') {
        const share = clamp((raises === 0 ? 0.6 : raises === 1 ? 0.36 : 0.14) * entering * (headsUp ? 1.5 : 1), 0.06, 1)
        like = (s) => (s < 1 - share ? 0.05 : s > 0.95 && !p.allIn ? 0.35 : 1)
      } else like = (s) => (s > 0.88 ? 0.3 : 1)
    } else if (p.kind === 'raise') {
      const raised = t.log.slice(0, n).some((x) => x.street === p.street && x.kind === 'raise')
      const from = clamp(0.6 + 0.17 * Math.min(p.size, 1.6) + (raised ? 0.09 : 0) - (aggression - 1) * 0.12, 0.3, 0.95)
      const bluff = clamp((p.street === 3 ? 0.13 : 0.2) * aggression * (raised ? 0.6 : 1), 0.05, 0.7)
      like = (s) => (s >= from ? 1 : bluff + (1 - bluff) * Math.exp((s - from) / 0.05))
    } else if (p.kind === 'call') {
      const from = 0.28 + 0.34 * Math.min(p.size, 1)
      like = (s) => (s < from ? 0.1 : s > 0.93 && !p.allIn ? 0.5 : 1)
    } else like = (s) => (s > 0.8 ? 0.45 : 1)
    for (let i = 0; i < PAIRS; i++) if (weight[i]) weight[i]! *= like(table[i]!)
  })
  return weight
}

// ---- Provare i finali ----
interface Rival { seat: number; strength: Float32Array; value: Float64Array; sorted: Float32Array }
interface Trials { count: number; mine: Float64Array; rivals: Rival[] }

function tryOut(t: Tournament, me: number, rivals: number[], tables: Float32Array[], count: number, random: () => number): Trials {
  const [a, b] = t.seats[me]!.cards as [CardId, CardId]
  const dead = new Uint8Array(52)
  for (const c of [a, b, ...t.board]) dead[c] = 1
  const now = tables[t.street]!
  const totals = rivals.map((seat) => {
    const running = rangeOf(t, seat, tables, dead)
    for (let i = 1; i < PAIRS; i++) running[i]! += running[i - 1]!
    return running
  })
  const result: Trials = {
    count, mine: new Float64Array(count),
    rivals: rivals.map((seat) => ({ seat, strength: new Float32Array(count), value: new Float64Array(count), sorted: new Float32Array(count) })),
  }
  const used = new Uint8Array(52)
  const board = [...t.board, ...Array<number>(5 - t.board.length).fill(0)]
  const hands = rivals.map(() => 0)
  for (let k = 0; k < count; k++) {
    used.set(dead)
    totals.forEach((running, r) => {
      const all = running[PAIRS - 1]!
      let i = 0
      // Se due avversari pescano la stessa carta si riprova; dopo un po' basta una mano qualunque.
      for (let attempt = 0; ; attempt++) {
        if (attempt < 25 && all > 0) i = search(running, random() * all)
        else i = Math.floor(random() * PAIRS)
        if (!used[FIRST[i]!] && !used[SECOND[i]!]) break
      }
      used[FIRST[i]!] = used[SECOND[i]!] = 1
      hands[r] = i
      result.rivals[r]!.strength[k] = now[i]!
    })
    for (let n = t.board.length; n < 5; n++) {
      let c = 0
      do c = Math.floor(random() * 52); while (used[c])
      used[c] = 1
      board[n] = c
    }
    result.mine[k] = score([a, b, ...board])
    hands.forEach((i, r) => { result.rivals[r]!.value[k] = score([FIRST[i]!, SECOND[i]!, ...board]) })
  }
  for (const r of result.rivals) r.sorted = r.strength.slice().sort()
  return result
}

function search(running: Float64Array, target: number): number {
  let [low, high] = [0, PAIRS - 1]
  while (low < high) {
    const middle = (low + high) >> 1
    if (running[middle]! > target) high = middle
    else low = middle + 1
  }
  return low
}

/**
 * Quante fiches si guadagnano in media portando a `total` quello che ho messo nel piatto. Lasciare vale 0.
 * `folds` dice, per ogni avversario, quanto spesso lascia: lascia con le sue carte peggiori.
 */
function expected(t: Tournament, me: number, trials: Trials, total: number, folds: number[], keep: number): number {
  const mine = t.seats[me]!
  const limits = trials.rivals.map((r, i) => (folds[i]! <= 0 ? -1 : r.sorted[Math.min(trials.count - 1, Math.floor(folds[i]! * trials.count))]!))
  const inTrial = new Set(trials.rivals.map((r) => r.seat))
  const paid = trials.rivals.map((r) => t.seats[r.seat]!.paid)
  const reach = trials.rivals.map((r) => Math.max(t.seats[r.seat]!.paid, Math.min(total, t.seats[r.seat]!.paid + t.seats[r.seat]!.chips)))
  // Le fiches già lasciate nel piatto da chi non c'è più.
  const loose = t.seats.filter((_, i) => i !== me && !inTrial.has(i)).map((s) => Math.min(s.paid, total))
  let sum = 0
  for (let k = 0; k < trials.count; k++) {
    // Chi mi batte si prende la parte fino a quanto ha messo; il resto è mio.
    let beaten = 0
    let ties = 1
    let called = false
    trials.rivals.forEach((r, i) => {
      if (r.strength[k]! < limits[i]!) return
      called = true
      if (r.value[k]! > trials.mine[k]!) beaten = Math.max(beaten, Math.min(total, reach[i]!))
      else if (r.value[k] === trials.mine[k]) ties++
    })
    let gain = total - beaten
    for (const chips of loose) gain += Math.max(0, chips - beaten)
    trials.rivals.forEach((r, i) => {
      gain += Math.max(0, Math.min(total, r.strength[k]! < limits[i]! ? paid[i]! : reach[i]!) - beaten)
    })
    // Le mie fiches che nessuno copre tornano indietro comunque: `keep` pesa solo sul resto.
    sum += called ? total - mine.paid + (gain / ties - (total - mine.paid)) * (gain > total - mine.paid ? keep : 1) : gain
  }
  return sum / trials.count - (total - mine.paid)
}

// ---- Decidere ----
export function decide(view: Tournament, style: Style, random: () => number = Math.random, count = 500): Action {
  const me = view.turn!
  const seat = view.seats[me]!
  const can = options(view)
  const [small, big] = blinds(view.hand)
  const rivals = view.seats.map((_, i) => i).filter((i) => i !== me && isAlive(view.seats[i]!) && !view.seats[i]!.folded)
  const deepest = Math.max(...rivals.map((i) => view.seats[i]!.chips + view.seats[i]!.bet))
  /** Le fiches che contano davvero: di più non se ne possono perdere. */
  const effective = Math.min(seat.chips + seat.bet, deepest)
  const headsUp = view.seats.filter(isAlive).length === 2
  const raises = view.log.filter((p) => p.street === 0 && p.kind === 'raise')
  const wild = Math.max(...rivals.map((i) => shoving(view, i)))
  const toRaise = (amount: number): Action => {
    const to = clamp(Math.round(amount / small) * small, can.min, can.max)
    // Se resterebbe poco o niente, tanto vale mettere tutto.
    return { type: 'raise', to: to - seat.bet > seat.chips * 0.6 || to >= deepest ? Math.min(can.max, Math.max(can.min, deepest)) : to }
  }

  if (view.street === 0 && effective > big * 12) {
    const strength = PREFLOP[pairIndex(seat.cards[0]!, seat.cards[1]!)]!
    const behind = view.seats.filter((s, i) => i !== me && isAlive(s) && !s.folded && !s.acted && s.chips > 0).length
    const limpers = view.log.filter((p) => p.kind === 'call').length
    if (!raises.length) {
      const share = clamp((opening(behind, headsUp) * style.loose * (1 - 0.75 * wild)) / (1 + limpers * 0.5), 0, 0.95)
      if (can.canRaise && strength >= 1 - share) return toRaise(big * ((headsUp ? 2.2 : 2.5) + limpers))
      if (!can.call) return { type: 'call' }
      const cheap = can.call <= small || limpers > 0
      return cheap && strength > (headsUp ? 0.15 : 0.55) + wild * 0.5 ? { type: 'call' } : { type: 'fold' }
    }
    const last = raises.at(-1)!
    const theirs = raisingShare(view, last.seat, raises.length - 1, last.behind, last.allIn ? last.amount / big : null)
    const inPosition = lastToSpeak(view, me)
    const value = strength >= 1 - theirs * 0.24 * style.bold
    const bluff = raises.length === 1 && theirs > 0.2 && strength > 0.5 && random() < 0.09 * style.bold
    if (can.canRaise && !last.allIn && (value || bluff)) return toRaise(last.amount * (raises.length > 1 ? 2.3 : inPosition ? 3 : 3.8))
  }

  const tables = [PREFLOP, ...[3, 4, 5].slice(0, view.street).map((n) => strengths(view.board.slice(0, n)))]
  const trials = tryOut(view, me, rivals, tables, count, random)
  const pot = potOf(view)
  const inPosition = lastToSpeak(view, me)
  // Prima della fine una mano non rende mai tutto quello che vale: di meno se si parla per primi.
  const keep = view.street === 3 ? 1 : view.street > 0 ? (inPosition ? 0.97 : 0.88)
    // Le carte deboli dopo il flop si lasciano quasi sempre: rendono molto meno di quanto promettono.
    : 0.68 + (inPosition ? 0.06 : 0) + 0.26 * PREFLOP[pairIndex(seat.cards[0]!, seat.cards[1]!)]!

  const folding = (raise: number) => trials.rivals.map(({ seat: i }) => {
    const rival = view.seats[i]!
    if (!rival.chips) return 0
    const stubborn = clamp(observed(rival.habits.folded, rival.habits.faced, 0.45, 12) / 0.45, 0.3, 1.6)
    if (view.street === 0) {
      const calls = clamp(0.44 - 0.013 * (Math.min(raise, rival.chips + rival.bet) / big), raises.length > 1 ? 0.4 : 0.1, 0.45) / Math.sqrt(headsUp ? 1 : 1.6)
      return clamp((1 - calls) * stubborn ** 0.6, 0, 0.93)
    }
    const share = (raise - view.toMatch) / (pot + raise - seat.bet)
    return clamp(share * stubborn * (view.street === 3 ? 0.88 : 0.78), 0, 0.92)
  })

  const choices: { action: Action; worth: number }[] = []
  if (can.call) choices.push({ action: { type: 'fold' }, worth: 0 })
  const closing = can.call >= seat.chips || rivals.every((i) => !view.seats[i]!.chips)
  // Chi non ha ancora risposto alla puntata di un altro spesso lascia.
  const waiting = trials.rivals.map(({ seat: i }) => {
    const rival = view.seats[i]!
    return rival.chips > 0 && !rival.acted && rival.bet < view.toMatch ? (view.street === 0 ? 0.8 : 0.55) : 0
  })
  // Pazienza: con tante fiches davanti non si rischia tutto per un vantaggio piccolo. Contro chi mette
  // tutto a ogni mano l'occasione buona arriva presto, quindi si aspetta ancora di più.
  const patience = (0.07 + 0.13 * wild) * clamp((effective / big - 8) / 25, 0, 1)
  const risk = can.call > effective * 0.4 ? can.call * patience : 0
  choices.push({ action: { type: 'call' }, worth: expected(view, me, trials, seat.paid + can.call, waiting, closing ? 1 : keep) - risk })

  if (can.canRaise) {
    const allIn = Math.min(can.max, Math.max(can.min, deepest))
    const sizes = view.street === 0 ? [] : [0.35, 0.65, 1].map((part) => toRaise(view.toMatch + (pot + can.call) * part))
    const shoveRatio = (allIn - view.toMatch) / (pot + can.call)
    if (view.street === 0 ? effective <= big * 16 || raises.length > 2 : shoveRatio < 1.3) sizes.push({ type: 'raise', to: allIn })
    const seen = new Set<number>()
    for (const action of sizes) {
      if (action.type !== 'raise' || seen.has(action.to)) continue
      seen.add(action.to)
      const worth = expected(view, me, trials, seat.paid + action.to - seat.bet, folding(action.to), action.to >= allIn ? 1 : keep + 0.03)
      choices.push({ action, worth: worth + (style.bold - 1) * 0.04 * pot })
    }
  }

  const best = Math.max(...choices.map((c) => c.worth))
  const heat = 0.03 * pot
  const odds = choices.map((c) => Math.exp((c.worth - best) / heat))
  let pick = random() * odds.reduce((a, b) => a + b, 0)
  return choices.find((_, i) => (pick -= odds[i]!) < 0)?.action ?? choices[0]!.action
}

/** Nei prossimi giri parlerà per ultimo tra chi è rimasto? */
function lastToSpeak(t: Tournament, me: number): boolean {
  const n = t.seats.length
  const turn = (seat: number) => (seat - t.dealer - 1 + 2 * n) % n
  return t.seats.every((s, i) => i === me || !isAlive(s) || s.folded || !s.chips || turn(i) < turn(me))
}
