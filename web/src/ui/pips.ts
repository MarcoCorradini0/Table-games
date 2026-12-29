import { rank, type CardId } from '../game/cards'

/** Un seme sulla carta: centro e grandezza in centesimi della larghezza della carta. */
export interface Spot { x: number; y: number; size: number; flipped: boolean }

const T = 1 / 3
/** La stessa riga a sinistra e a destra. */
const pairs = (...rows: number[]): [number, number][] => rows.flatMap((y) => [[0, y], [1, y]])

/** Dall'asso al dieci, disposti come nel mazzo vero: colonna e riga vanno da 0 a 1. */
const LAYOUTS: readonly [size: number, spots: [number, number][]][] = [
  [62, [[0.5, 0.5]]],
  [30, [[0.5, 0], [0.5, 1]]],
  [27, [[0.5, 0], [0.5, 0.5], [0.5, 1]]],
  [30, pairs(0, 1)],
  [27, [...pairs(0, 1), [0.5, 0.5]]],
  [26, pairs(0, 0.5, 1)],
  [24, [...pairs(0, 0.5, 1), [0.5, 0.25]]],
  [24, [...pairs(0, 0.5, 1), [0.5, 0.25], [0.5, 0.75]]],
  [21, [...pairs(0, T, 2 * T, 1), [0.5, 0.5]]],
  [21, [...pairs(0, T, 2 * T, 1), [0.5, T / 2], [0.5, 1 - T / 2]]],
]

/** I semi di una carta con il numero, sotto la riga dell'indice. Le figure non ne hanno. */
export function spotsOf(card: CardId): Spot[] {
  const layout = LAYOUTS[rank(card)]
  if (!layout) return []
  const [size, spots] = layout
  const [left, top, bottom] = [14 + size / 2, 48 + size / 2, 133 - size / 2]
  return spots.map(([col, row]) => ({
    x: left + (100 - 2 * left) * col, y: top + (bottom - top) * row, size, flipped: row > 0.5,
  }))
}
