import { DECK, isRed, rank, suitIndex, type CardId } from './cards'

/** Il solitario classico (Klondike). Come per Scala 40 si salvano solo le mosse: il tavolo si ricalcola. */
export type Draw = 1 | 3

export interface Column { cards: readonly CardId[]; /** Quante, dall'alto, sono coperte. */ down: number }
export interface Table {
  draw: Draw
  /** L'ultima e' la prossima da pescare. */
  stock: readonly CardId[]
  waste: readonly CardId[]
  /** Quante carte ha gia' in cima ogni seme: 0 = manca l'asso, 13 = completo. */
  up: readonly number[]
  columns: readonly Column[]
}

/** Mucchi: 0-6 le colonne, 7-10 i semi in cima, 11 gli scarti, 12 il mazzo. */
export const FOUNDATION = 7
export const WASTE = 11
export const STOCK = 12

export type Move = readonly [from: number, to: number, count: number]
/** Pesca; a mazzo finito rigira gli scarti. */
export const DRAW: Move = [STOCK, WASTE, 0]

export function start(deal: readonly CardId[], draw: Draw): Table {
  if (deal.length !== 52 || new Set(deal).size !== 52 || !deal.every((c) => DECK.includes(c))) throw new Error('mazzo non valido')
  const columns = Array.from({ length: 7 }, (_, down) => ({ cards: [] as CardId[], down }))
  let next = 0
  for (let row = 0; row < 7; row++) for (let c = row; c < 7; c++) columns[c]!.cards.push(deal[next++]!)
  return { draw, stock: deal.slice(next).reverse(), waste: [], up: [0, 0, 0, 0], columns }
}

/** Le carte che si alzerebbero; vuoto se da li' non se ne possono prendere cosi' tante. */
export function lift(table: Table, from: number, count: number): readonly CardId[] {
  if (from < FOUNDATION) {
    const { cards, down } = table.columns[from]!
    return count >= 1 && count <= cards.length - down ? cards.slice(-count) : []
  }
  if (count !== 1) return []
  if (from === WASTE) return table.waste.slice(-1)
  const suit = from - FOUNDATION
  return from < WASTE && table.up[suit]! > 0 ? [suit * 13 + table.up[suit]! - 1] : []
}

export function fits(table: Table, cards: readonly CardId[], to: number): boolean {
  const first = cards[0]
  if (first === undefined) return false
  if (to < FOUNDATION) {
    const last = table.columns[to]!.cards.at(-1)
    return last === undefined ? rank(first) === 12 : rank(last) === rank(first) + 1 && isRed(last) !== isRed(first)
  }
  const suit = to - FOUNDATION
  return to < WASTE && cards.length === 1 && suitIndex(first) === suit && rank(first) === table.up[suit]
}

const replaceAt = <T>(list: readonly T[], at: number, value: T): T[] => list.map((x, i) => (i === at ? value : x))

/** Gioca una mossa e restituisce il tavolo nuovo. Se la mossa non e' valida lancia un errore. */
export function play(table: Table, [from, to, count]: Move): Table {
  if (from === STOCK) {
    if (table.stock.length) {
      const drawn = table.stock.slice(-table.draw).reverse()
      return { ...table, stock: table.stock.slice(0, -table.draw), waste: [...table.waste, ...drawn] }
    }
    if (!table.waste.length) throw new Error('mazzo vuoto')
    return { ...table, stock: [...table.waste].reverse(), waste: [] }
  }
  const cards = lift(table, from, count)
  if (from === to || !fits(table, cards, to)) throw new Error('mossa non valida')

  let { waste, up, columns } = table
  if (from === WASTE) waste = waste.slice(0, -1)
  else if (from >= FOUNDATION) up = replaceAt(up, from - FOUNDATION, up[from - FOUNDATION]! - 1)
  else {
    const left = columns[from]!.cards.slice(0, -count)
    // Se resta scoperta una carta girata, si volta.
    columns = replaceAt(columns, from, { cards: left, down: Math.min(columns[from]!.down, Math.max(0, left.length - 1)) })
  }
  if (to >= FOUNDATION) up = replaceAt(up, to - FOUNDATION, up[to - FOUNDATION]! + 1)
  else columns = replaceAt(columns, to, { ...columns[to]!, cards: [...columns[to]!.cards, ...cards] })
  return { ...table, waste, up, columns }
}

export const isWon = (table: Table): boolean => table.up.every((n) => n === 13)

/** Dove va una carta se la si tocca soltanto: prima in cima, poi su un'altra colonna. */
export function bestMove(table: Table, from: number, count: number): Move | null {
  const cards = lift(table, from, count)
  if (!cards.length || (from >= FOUNDATION && from !== WASTE)) return null
  const home = FOUNDATION + suitIndex(cards[0]!)
  if (fits(table, cards, home)) return [from, home, 1]
  const columns = table.columns.map((_, i) => i).filter((i) => i !== from && fits(table, cards, i))
  const occupied = columns.find((i) => table.columns[i]!.cards.length)
  if (occupied !== undefined) return [from, occupied, count]
  // Un re che e' gia' in fondo alla sua colonna non guadagna niente a cambiare posto.
  const alreadyFirst = from < FOUNDATION && table.columns[from]!.cards.length === count
  return columns.length && !alreadyFirst ? [from, columns[0]!, count] : null
}

/** Niente piu' carte coperte: il resto e' solo da mettere in ordine. */
export const canFinish = (table: Table): boolean =>
  !isWon(table) && table.columns.every((c) => c.down === 0) && (table.draw === 1 || table.stock.length + table.waste.length === 0)

/** La prossima mossa per completare da solo un tavolo con canFinish. */
export function finishingMove(table: Table): Move {
  for (const from of [0, 1, 2, 3, 4, 5, 6, WASTE]) {
    const card = lift(table, from, 1)
    if (card.length && fits(table, card, FOUNDATION + suitIndex(card[0]!))) return [from, FOUNDATION + suitIndex(card[0]!), 1]
  }
  return DRAW
}

export interface Game {
  deal: readonly CardId[]
  draw: Draw
  moves: readonly Move[]
  seconds: number
  /** Dopo la prima mossa conta come giocata, anche se poi si annulla tutto. */
  counted: boolean
}
export const replay = (game: Game): Table => game.moves.reduce(play, start(game.deal, game.draw))

export interface Tally { played: number; won: number; streak: number; bestStreak: number; bestSeconds: number | null }
export const noGames: Tally = { played: 0, won: 0, streak: 0, bestStreak: 0, bestSeconds: null }

export const began = (r: Tally): Tally => ({ ...r, played: r.played + 1 })
export const abandoned = (r: Tally): Tally => ({ ...r, streak: 0 })
export function won(r: Tally, seconds: number): Tally {
  const streak = r.streak + 1
  return {
    ...r, won: r.won + 1, streak,
    bestStreak: Math.max(r.bestStreak, streak),
    bestSeconds: Math.min(r.bestSeconds ?? Infinity, seconds),
  }
}
