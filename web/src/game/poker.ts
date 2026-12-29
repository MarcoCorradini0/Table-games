import type { CardId } from './cards'

/**
 * Quanto vale una mano di poker, da 5 a 7 carte: un numero solo, piu' alto = piu' forte.
 * Prima cifra (in base 16) il punto, poi le carte che decidono a parita' di punto.
 * Qui l'asso vale 12 e il due 0, al contrario di cards.ts.
 */
export const Rank = { High: 0, Pair: 1, TwoPair: 2, Trips: 3, Straight: 4, Flush: 5, Full: 6, Quads: 7, StraightFlush: 8 } as const
export type Rank = (typeof Rank)[keyof typeof Rank]

export const height = (card: CardId): number => (card + 12) % 13

/** Per ognuno dei 8192 insiemi di valori: quanti sono, e fin dove arriva la scala piu' alta (-1 = niente scala). */
const COUNT = new Uint8Array(8192)
const STRAIGHT = new Int8Array(8192).fill(-1)
for (let mask = 1; mask < 8192; mask++) {
  COUNT[mask] = COUNT[mask >> 1]! + (mask & 1)
  // L'asso vale anche 1: A-2-3-4-5 e' una scala al cinque.
  for (let top = 12; top >= 3; top--) {
    const run = top === 3 ? 0b1000000001111 : 0b11111 << (top - 4)
    if ((mask & run) === run) { STRAIGHT[mask] = top; break }
  }
}
export const straightTop = (mask: number): number => STRAIGHT[mask]!

const suits = new Uint16Array(4)
const counts = new Uint8Array(13)

/** Le `n` carte piu' alte di un insieme, una cifra ciascuna, allineate a sinistra su 5 cifre meno `used`. */
function kickers(mask: number, n: number, used = 0): number {
  let value = 0
  let place = 4 - used
  for (let r = 12; r >= 0 && n > 0; r--) if (mask & (1 << r)) { value += r * 16 ** place--; n-- }
  return value
}
const as = (rank: Rank, rest: number) => rank * 16 ** 5 + rest

export function score(cards: readonly CardId[]): number {
  suits.fill(0)
  counts.fill(0)
  let all = 0
  for (const card of cards) {
    const r = height(card)
    suits[(card / 13) | 0]! |= 1 << r
    counts[r]!++
    all |= 1 << r
  }
  let flush = 0
  for (let s = 0; s < 4; s++) if (COUNT[suits[s]!]! >= 5) flush = suits[s]!
  if (flush && STRAIGHT[flush]! >= 0) return as(Rank.StraightFlush, STRAIGHT[flush]! * 16 ** 4)

  let [four, three, pair, second] = [-1, -1, -1, -1]
  for (let r = 12; r >= 0; r--) {
    const n = counts[r]!
    if (n === 4 && four < 0) four = r
    else if (n === 3 && three < 0) three = r
    else if (n >= 2) { if (pair < 0) pair = r; else if (second < 0) second = r }
  }
  const without = (...ranks: number[]) => ranks.reduce((mask, r) => mask & ~(1 << r), all)
  if (four >= 0) return as(Rank.Quads, four * 16 ** 4 + kickers(without(four), 1, 1))
  if (three >= 0 && pair >= 0) return as(Rank.Full, three * 16 ** 4 + pair * 16 ** 3)
  if (flush) return as(Rank.Flush, kickers(flush, 5))
  if (STRAIGHT[all]! >= 0) return as(Rank.Straight, STRAIGHT[all]! * 16 ** 4)
  if (three >= 0) return as(Rank.Trips, three * 16 ** 4 + kickers(without(three), 2, 1))
  if (second >= 0) return as(Rank.TwoPair, pair * 16 ** 4 + second * 16 ** 3 + kickers(without(pair, second), 1, 2))
  if (pair >= 0) return as(Rank.Pair, pair * 16 ** 4 + kickers(without(pair), 3, 1))
  return as(Rank.High, kickers(all, 5))
}

/** Le cinque carte che fanno il punto, da mettere in evidenza. */
export function bestFive(cards: readonly CardId[]): CardId[] {
  const target = score(cards)
  const pick = (from: number, chosen: CardId[]): CardId[] | null => {
    if (chosen.length === 5) return score(chosen) === target ? chosen : null
    for (let i = from; i < cards.length; i++) {
      const found = pick(i + 1, [...chosen, cards[i]!])
      if (found) return found
    }
    return null
  }
  return pick(0, []) ?? [...cards]
}

const MANY = ['due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'fanti', 'donne', 're', 'assi']
const UP_TO = ['al due', 'al tre', 'al quattro', 'al cinque', 'al sei', 'al sette', "all'otto", 'al nove', 'al dieci', 'al fante', 'alla donna', 'al re', "all'asso"]
const ONE = ['due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'fante', 'donna', 're', 'asso']

export function describe(value: number): string {
  const [first, second] = [Math.floor(value / 16 ** 4) % 16, Math.floor(value / 16 ** 3) % 16]
  switch (Math.floor(value / 16 ** 5) as Rank) {
    case Rank.StraightFlush: return first === 12 ? 'scala reale' : `scala colore ${UP_TO[first]}`
    case Rank.Quads: return `poker di ${MANY[first]}`
    case Rank.Full: return `full di ${MANY[first]} e ${MANY[second]}`
    case Rank.Flush: return `colore ${UP_TO[first]}`
    case Rank.Straight: return `scala ${UP_TO[first]}`
    case Rank.Trips: return `tris di ${MANY[first]}`
    case Rank.TwoPair: return `doppia coppia, ${MANY[first]} e ${MANY[second]}`
    case Rank.Pair: return `coppia di ${MANY[first]}`
    default: return `carta alta, ${ONE[first]}`
  }
}
