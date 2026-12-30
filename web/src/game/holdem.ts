import type { CardId } from './cards'
import { score } from './poker'

/**
 * Un torneo di Texas Hold'em senza limite: fiches finte, bui che crescono, vince chi resta con tutte.
 * Il posto 0 è chi gioca col telefono. Lo stato è un oggetto semplice: si salva così com'è.
 */

/** Con quante fiches ci si siede: con 1500 bastano pochi colpi, con 6000 c'è tempo per rifarsi. */
export type Stack = 1500 | 3000 | 6000
const HANDS_PER_LEVEL = 8
const BLINDS = [[10, 20], [15, 30], [25, 50], [50, 100], [75, 150], [100, 200], [150, 300], [250, 500], [400, 800], [600, 1200], [1000, 2000]] as const

export const blinds = (hand: number): readonly [small: number, big: number] =>
  BLINDS[Math.min(BLINDS.length - 1, Math.floor((hand - 1) / HANDS_PER_LEVEL))]!
/** Tra quante mani crescono i bui. */
export const handsToRise = (hand: number): number => HANDS_PER_LEVEL - ((hand - 1) % HANDS_PER_LEVEL)

/** Come gioca di solito: lo vedono tutti al tavolo, e gli avversari ne tengono conto. */
interface Habits {
  hands: number; /** Mani giocate di sua volontà e rilanciate prima del flop. */ entered: number; raised: number
  /** Mani in cui ha messo tutto prima del flop. */ shoved: number
  /** Volte che ha dovuto rispondere a una puntata, e quante ha lasciato. */ faced: number; folded: number
  /** Dopo il flop: volte che ha parlato, e quante ha puntato. */ spoke: number; bet: number
}

export interface Seat {
  name: string
  chips: number
  /** Puntate in questo giro. */
  bet: number
  /** Messe nel piatto in tutta la mano. */
  paid: number
  cards: readonly CardId[]
  folded: boolean
  /** Ha già parlato dopo l'ultimo rilancio pieno. */
  acted: boolean
  /** A che posto è arrivato, quando è fuori dal torneo. */
  place: number | null
  habits: Habits
}

export type Action = { type: 'fold' } | { type: 'call' } | { type: 'raise'; to: number }
type Kind = 'fold' | 'check' | 'call' | 'raise'

/** Una mossa già fatta: la sanno tutti. `size` è il rilancio in proporzione al piatto. */
export interface Played { seat: number; street: number; kind: Kind; amount: number; size: number; allIn: boolean; behind: number }

interface Pot { amount: number; winners: number[] }
interface Result { pots: Pot[]; /** Le carte si vedono solo se si arriva a confrontarle. */ shown: boolean; won: number[] }

export interface Tournament {
  seats: readonly Seat[]
  dealer: number
  hand: number
  deck: readonly CardId[]
  board: readonly CardId[]
  /** 0 prima del flop, 1 flop, 2 turn, 3 river. */
  street: number
  /** A chi tocca; null quando il giro è finito e si va avanti con advance(). */
  turn: number | null
  toMatch: number
  lastRaise: number
  log: readonly Played[]
  result: Result | null
}

const inHand = (s: Seat) => s.place === null && !s.folded
export const isAlive = (s: Seat): boolean => s.place === null
export const potOf = (t: Tournament): number => t.seats.reduce((sum, s) => sum + s.paid, 0)

/** Il primo dopo `from`, in senso orario, che soddisfa la condizione. */
function after(seats: readonly Seat[], from: number, ok: (s: Seat) => boolean): number | null {
  for (let i = 1; i <= seats.length; i++) {
    const seat = (from + i) % seats.length
    if (ok(seats[seat]!)) return seat
  }
  return null
}
const edit = (seats: readonly Seat[], at: number, change: Partial<Seat>) => seats.map((s, i) => (i === at ? { ...s, ...change } : s))

export function sitDown(names: readonly string[], deck: readonly CardId[], dealer = 0, stack: Stack = 1500): Tournament {
  const seats = names.map((name): Seat => ({
    name, chips: stack, bet: 0, paid: 0, cards: [], folded: false, acted: false, place: null,
    habits: { hands: 0, entered: 0, raised: 0, shoved: 0, faced: 0, folded: 0, spoke: 0, bet: 0 },
  }))
  return deal({ seats, dealer, hand: 0, deck, board: [], street: 0, turn: null, toMatch: 0, lastRaise: 0, log: [], result: null }, deck)
}

/** La mano successiva: chi è senza fiches esce, il mazziere passa al prossimo. */
export function nextHand(t: Tournament, deck: readonly CardId[]): Tournament {
  if (!t.result) throw new Error('la mano non è finita')
  const busted = t.seats.map((s, i) => ({ s, i })).filter(({ s }) => isAlive(s) && s.chips === 0)
  // Fuori insieme: resta davanti chi aveva più fiches.
  busted.sort((a, b) => b.s.paid - a.s.paid)
  const left = t.seats.filter((s) => isAlive(s) && s.chips > 0).length
  const seats = t.seats.map((s, i) => {
    const order = busted.findIndex((b) => b.i === i)
    return order < 0 ? s : { ...s, place: left + 1 + order, cards: [] }
  })
  if (left === 1) return { ...t, seats: seats.map((s) => (isAlive(s) ? { ...s, place: 1 } : s)) }
  return deal({ ...t, seats, dealer: after(seats, t.dealer, isAlive)! }, deck)
}
export const isOver = (t: Tournament): boolean => t.seats[0]!.place !== null

function deal(t: Tournament, deck: readonly CardId[]): Tournament {
  const hand = t.hand + 1
  let next = 0
  let seats: Seat[] = t.seats.map((s) => {
    const ready = { ...s, bet: 0, paid: 0, folded: false, acted: false, cards: [] as CardId[] }
    if (!isAlive(s)) return ready
    ready.cards = [deck[next]!, deck[next + 1]!]
    next += 2
    ready.habits = { ...s.habits, hands: s.habits.hands + 1 }
    return ready
  })
  const [small, big] = blinds(hand)
  // In due il buio piccolo è il mazziere.
  const headsUp = seats.filter(isAlive).length === 2
  const smallSeat = headsUp ? t.dealer : after(seats, t.dealer, isAlive)!
  const bigSeat = after(seats, smallSeat, isAlive)!
  for (const [seat, blind] of [[smallSeat, small], [bigSeat, big]] as const) {
    const paid = Math.min(blind, seats[seat]!.chips)
    seats = edit(seats, seat, { bet: paid, paid, chips: seats[seat]!.chips - paid })
  }
  const table: Tournament = {
    seats, dealer: t.dealer, hand, deck: deck.slice(next), board: [], street: 0, turn: null, toMatch: big, lastRaise: big, log: [], result: null,
  }
  return { ...table, turn: nextToAct(table, bigSeat) }
}

/** Chi deve ancora parlare; null se il giro di puntate è finito. */
function nextToAct(t: Tournament, from: number): number | null {
  const playing = t.seats.filter(inHand)
  if (playing.length < 2) return null
  const withChips = playing.filter((s) => s.chips > 0)
  // Se gli altri hanno già messo tutto non c'è più niente da decidere.
  if (withChips.length === 1 && withChips[0]!.bet >= Math.max(...playing.filter((s) => s !== withChips[0]).map((s) => s.bet))) return null
  return after(t.seats, from, (s) => inHand(s) && s.chips > 0 && (!s.acted || s.bet < t.toMatch))
}

interface Options { /** Quanto manca per vedere: 0 = si può restare gratis. */ call: number; canRaise: boolean; /** Rilancio minimo e massimo, come totale nel giro. */ min: number; max: number }

export function options(t: Tournament): Options {
  const me = t.seats[t.turn!]!
  const max = me.bet + me.chips
  const others = t.seats.some((s, i) => i !== t.turn && inHand(s) && s.chips > 0)
  return {
    call: Math.min(t.toMatch - me.bet, me.chips),
    // Chi ha già parlato può rilanciare di nuovo solo dopo un rilancio pieno, non dopo un "tutto" più piccolo.
    canRaise: max > t.toMatch && others && !me.acted,
    min: Math.min(t.toMatch + t.lastRaise, max),
    max,
  }
}

export function act(t: Tournament, action: Action): Tournament {
  if (t.turn === null) throw new Error('non tocca a nessuno')
  const seat = t.turn
  const me = t.seats[seat]!
  const { call, canRaise, min, max } = options(t)
  const pot = potOf(t)
  let { toMatch, lastRaise } = t
  let seats = t.seats
  let kind: Kind = action.type === 'call' && call === 0 ? 'check' : action.type
  let to = me.bet
  if (action.type === 'fold') seats = edit(seats, seat, { folded: true, acted: true })
  else {
    to = action.type === 'raise' ? action.to : me.bet + call
    if (action.type === 'raise') {
      if (!canRaise || !Number.isInteger(to) || to > max || to < min) throw new Error('rilancio non valido')
      const raise = to - toMatch
      if (raise >= lastRaise) {
        lastRaise = raise
        seats = seats.map((s) => ({ ...s, acted: false }))
      }
      toMatch = to
    }
    seats = edit(seats, seat, { bet: to, paid: me.paid + to - me.bet, chips: me.chips - (to - me.bet), acted: true })
  }

  const first = !t.log.some((p) => p.seat === seat)
  const h = me.habits
  const raisedBefore = t.log.some((p) => p.seat === seat && p.street === 0 && p.kind === 'raise')
  const facing = call > 0 && (t.street > 0 || t.log.some((p) => p.kind === 'raise'))
  seats = edit(seats, seat, {
    habits: {
      hands: h.hands,
      entered: h.entered + (t.street === 0 && first && (kind === 'call' || kind === 'raise') ? 1 : 0),
      raised: h.raised + (t.street === 0 && kind === 'raise' && !raisedBefore ? 1 : 0),
      shoved: h.shoved + (t.street === 0 && kind === 'raise' && to === max ? 1 : 0),
      faced: h.faced + (facing ? 1 : 0),
      folded: h.folded + (facing && kind === 'fold' ? 1 : 0),
      spoke: h.spoke + (t.street > 0 ? 1 : 0),
      bet: h.bet + (t.street > 0 && kind === 'raise' ? 1 : 0),
    },
  })
  const behind = t.seats.filter((s, i) => i !== seat && inHand(s) && !s.acted && s.chips > 0).length
  const played: Played = {
    seat, street: t.street, kind, amount: to, behind,
    size: kind === 'raise' ? (to - t.toMatch) / (pot + call) : call / pot, allIn: seats[seat]!.chips === 0,
  }
  const table = { ...t, seats, toMatch, lastRaise, log: [...t.log, played] }
  return { ...table, turn: nextToAct(table, seat) }
}

/** Quando nessuno deve più parlare: gira le carte del giro dopo, oppure assegna il piatto. */
export function advance(t: Tournament): Tournament {
  if (t.turn !== null || t.result) throw new Error('il giro non è finito')
  if (t.seats.filter(inHand).length === 1 || t.street === 3) return settle(t)
  const count = t.street === 0 ? 3 : 1
  const table: Tournament = {
    ...t, street: t.street + 1, board: [...t.board, ...t.deck.slice(0, count)], deck: t.deck.slice(count),
    seats: t.seats.map((s) => ({ ...s, bet: 0, acted: false })), toMatch: 0, lastRaise: blinds(t.hand)[1],
  }
  return { ...table, turn: nextToAct(table, t.dealer) }
}

/** Nessuno può più puntare e mancano ancora carte: si scoprono le mani e si gira il resto. */
export const isShowdown = (t: Tournament): boolean =>
  t.result?.shown ?? (t.turn === null && t.seats.filter(inHand).length > 1 && t.seats.filter((s) => inHand(s) && s.chips > 0).length < 2)

function settle(t: Tournament): Tournament {
  const playing = t.seats.map((s, i) => ({ s, i })).filter(({ s }) => inHand(s))
  const shown = playing.length > 1
  const value = new Map(playing.map(({ s, i }) => [i, shown ? score([...s.cards, ...t.board]) : 0]))
  const won = t.seats.map(() => 0)
  const pots: Pot[] = []

  // Un piatto per ogni livello: chi ha messo meno fiches concorre solo per la sua parte.
  let floor = 0
  for (const level of [...new Set(playing.map(({ s }) => s.paid))].sort((a, b) => a - b)) {
    const amount = t.seats.reduce((sum, s) => sum + Math.max(0, Math.min(s.paid, level) - floor), 0)
    floor = level
    if (!amount) continue
    const rivals = playing.filter(({ s }) => s.paid >= level).map(({ i }) => i)
    const best = Math.max(...rivals.map((i) => value.get(i)!))
    const winners = rivals.filter((i) => value.get(i) === best)
    // Le fiches che non si dividono vanno ai primi dopo il mazziere.
    const order = [...winners].sort((a, b) => distance(t, a) - distance(t, b))
    order.forEach((i, n) => { won[i]! += Math.floor(amount / winners.length) + (n < amount % winners.length ? 1 : 0) })
    // Le fiches che nessuno ha coperto tornano indietro: non sono un piatto vinto.
    const covered = t.seats.filter((s) => s.paid >= level).length > 1 || rivals.length > 1
    if (covered || !pots.length) pots.push({ amount, winners })
  }
  // Quello che hanno lasciato i passati sopra l'ultimo livello.
  const over = t.seats.reduce((sum, s) => sum + Math.max(0, s.paid - floor), 0)
  if (over) { won[pots.at(-1)!.winners[0]!]! += over; pots.at(-1)!.amount += over }
  return { ...t, seats: t.seats.map((s, i) => ({ ...s, chips: s.chips + won[i]! })), result: { pots: joined(pots), shown, won } }
}

const distance = (t: Tournament, seat: number) => (seat - t.dealer - 1 + t.seats.length * 2) % t.seats.length

/** Piatti vicini con gli stessi vincitori sono un piatto solo. */
function joined(pots: Pot[]): Pot[] {
  const result: Pot[] = []
  for (const pot of pots) {
    const last = result.at(-1)
    if (last && last.winners.join() === pot.winners.join()) last.amount += pot.amount
    else result.push({ ...pot })
  }
  return result
}

/** Le carte che sarebbero uscite, se la mano non fosse finita prima. */
export const missed = (t: Tournament): readonly CardId[] => (t.result ? t.deck.slice(0, 5 - t.board.length) : [])

interface WhatIf { /** Il punto che si sarebbe fatto. */ value: number; /** Come sarebbe andata; null se gli altri non hanno scoperto le carte. */ end: 'win' | 'tie' | 'lose' | null }

/** Come sarebbe finita per chi ha lasciato, se fosse rimasto fino in fondo. */
export function whatIf(t: Tournament, seat: number): WhatIf {
  const value = score([...t.seats[seat]!.cards, ...t.board, ...missed(t)])
  if (!t.result?.shown) return { value, end: null }
  const best = Math.max(...t.seats.filter(inHand).map((s) => score([...s.cards, ...t.board])))
  return { value, end: value > best ? 'win' : value === best ? 'tie' : 'lose' }
}

export interface PokerTally {
  /** I tornei. */
  played: number; won: number; streak: number; bestStreak: number
  /** Le singole mani. */
  hands: number; handsWon: number; bestPot: number; /** Il punto più alto fatto senza lasciare. */ bestHand: number
}
export const noTournaments: PokerTally = { played: 0, won: 0, streak: 0, bestStreak: 0, hands: 0, handsWon: 0, bestPot: 0, bestHand: 0 }

/** Conta una mano appena finita, vista dal posto 0. */
export function countHand(r: PokerTally, t: Tournament): PokerTally {
  const me = t.seats[0]!
  const pots = t.result!.pots.filter((p) => p.winners.includes(0))
  const value = me.folded || t.board.length < 3 ? 0 : score([...me.cards, ...t.board])
  return {
    ...r, hands: r.hands + 1, handsWon: r.handsWon + (pots.length ? 1 : 0),
    bestPot: Math.max(r.bestPot, pots.reduce((sum, p) => sum + p.amount, 0)), bestHand: Math.max(r.bestHand, value),
  }
}

export function finished(r: PokerTally, won: boolean): PokerTally {
  const streak = won ? r.streak + 1 : 0
  return { ...r, played: r.played + 1, won: r.won + (won ? 1 : 0), streak, bestStreak: Math.max(r.bestStreak, streak) }
}
