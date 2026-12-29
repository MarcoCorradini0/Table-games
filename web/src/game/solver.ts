import { isRed, rank, shuffled, suitIndex, type CardId } from './cards'
import { DRAW, FOUNDATION, isWon, start, WASTE, type Draw, type Move, type Table } from './klondike'

/**
 * Cerca una strada fino alla vittoria conoscendo anche le carte coperte. Prova prima le posizioni piu'
 * promettenti e si ferma dopo `limit` posizioni: null vuol dire "non l'ho trovata", non "non esiste".
 */
export function solve(table: Table, limit: number): Move[] | null {
  if (isWon(table)) return []
  const root: Node = {
    cards: table.columns.map((c) => c.cards), down: table.columns.map((c) => c.down), up: table.up,
    talon: [...table.waste, ...[...table.stock].reverse()], at: table.waste.length,
    parent: null, moves: [], steps: 0, score: 0,
  }
  const seen = new Set([keyOf(root, table.draw)])
  const open = new Heap()
  open.push(root)
  for (let tried = 0; tried < limit; tried++) {
    const node = open.pop()
    if (!node) return null
    for (const next of successors(node, table.draw)) {
      if (next.up.every((n) => n === 13)) return path(next)
      const key = keyOf(next, table.draw)
      if (seen.has(key)) continue
      seen.add(key)
      open.push(next)
    }
  }
  return null
}

/** Mescola finche' non esce una partita che si puo' vincere. */
export function winnableDeal(draw: Draw, limit = 3000): CardId[] {
  for (;;) {
    const deal = shuffled()
    if (solve(start(deal, draw), limit)) return deal
  }
}

/** Scarti e mazzo diventano una fila sola (talon): `at` dice quante ne sono gia' uscite. */
interface Node {
  cards: readonly (readonly CardId[])[]
  down: readonly number[]
  up: readonly number[]
  talon: readonly CardId[]
  at: number
  parent: Node | null
  moves: Move[]
  steps: number
  score: number
}

function path(node: Node): Move[] {
  const moves: Move[][] = []
  for (let n: Node | null = node; n; n = n.parent) moves.push(n.moves)
  return moves.reverse().flat()
}

/** Le colonne scambiate di posto sono la stessa posizione. Pescando una carta alla volta il punto del mazzo non conta. */
function keyOf(n: Node, draw: Draw): string {
  const columns = n.cards.map((c, i) => String.fromCharCode(65 + n.down[i]!, ...c.map((x) => 100 + x))).sort()
  return `${n.up.join()}|${draw === 1 ? '' : n.at}|${columns.join()}`
}

const stacks = (card: CardId, on: CardId | undefined) =>
  on === undefined ? rank(card) === 12 : rank(on) === rank(card) + 1 && isRed(on) !== isRed(card)

function successors(n: Node, draw: Draw): Node[] {
  const result: Node[] = []
  const goesUp = (card: CardId | undefined) => card !== undefined && n.up[suitIndex(card)] === rank(card)
  /** Mandarla su non puo' far danno: in colonna non servirebbe piu' a niente. */
  const isSafe = (card: CardId) => {
    const other = isRed(card) ? [0, 2] : [1, 3]
    return other.every((s) => n.up[s]! >= rank(card) - 1)
  }

  const fromColumn = (from: number, count: number, to: number) => {
    const source = n.cards[from]!
    const left = source.slice(0, -count)
    const cards = [...n.cards]
    const down = [...n.down]
    cards[from] = left
    down[from] = Math.min(down[from]!, Math.max(0, left.length - 1))
    let up = n.up
    if (to >= FOUNDATION) up = raised(up, to - FOUNDATION)
    else cards[to] = [...cards[to]!, ...source.slice(-count)]
    return node(n, { cards, down, up, talon: n.talon, at: n.at }, [[from, to, count]])
  }
  const fromTalon = (at: number, draws: number, to: number) => {
    const card = n.talon[at - 1]!
    const cards = [...n.cards]
    let up = n.up
    if (to >= FOUNDATION) up = raised(up, to - FOUNDATION)
    else cards[to] = [...cards[to]!, card]
    const talon = [...n.talon.slice(0, at - 1), ...n.talon.slice(at)]
    return node(n, { cards, down: n.down, up, talon, at: at - 1 }, [...Array<Move>(draws).fill(DRAW), [WASTE, to, 1]])
  }

  for (let i = 0; i < 7; i++) {
    const top = n.cards[i]!.at(-1)
    if (!goesUp(top)) continue
    const next = fromColumn(i, 1, FOUNDATION + suitIndex(top!))
    if (isSafe(top!)) return [next]
    result.push(next)
  }

  const empty = n.cards.findIndex((c) => !c.length)
  for (let from = 0; from < 7; from++) {
    const source = n.cards[from]!
    const run = source.length - n.down[from]!
    for (let count = run; count >= 1; count--) {
      // Spezzare una scala serve solo se la carta che resta scoperta puo' andare su.
      if (count < run && !goesUp(source[source.length - count - 1])) continue
      const first = source[source.length - count]!
      for (let to = 0; to < 7; to++) {
        if (to === from || !stacks(first, n.cards[to]!.at(-1))) continue
        if (!n.cards[to]!.length && (to !== empty || count === source.length)) continue
        result.push(fromColumn(from, count, to))
      }
    }
  }

  for (const [at, draws] of reachable(n.talon.length, n.at, draw)) {
    const card = n.talon[at - 1]!
    if (goesUp(card)) {
      const next = fromTalon(at, draws, FOUNDATION + suitIndex(card))
      if (draw === 1 && isSafe(card)) return [next]
      result.push(next)
    }
    for (let to = 0; to < 7; to++) {
      if (!stacks(card, n.cards[to]!.at(-1)) || (!n.cards[to]!.length && to !== empty)) continue
      result.push(fromTalon(at, draws, to))
    }
  }
  return result
}

/** Le carte del mazzo che si possono raggiungere: [quante uscite, dopo quante pescate]. */
function reachable(size: number, at: number, draw: Draw): [number, number][] {
  const found: [number, number][] = []
  const seen = new Set<number>()
  let position = at
  for (let draws = 0; ; draws++) {
    if (position > 0) {
      if (seen.has(position)) return found
      seen.add(position)
      found.push([position, draws])
    } else if (!size || (draws > 0 && seen.has(0))) return found
    else if (draws > 0) seen.add(0)
    position = position === size ? 0 : Math.min(size, position + draw)
  }
}

const raised = (up: readonly number[], suit: number) => up.map((n, i) => (i === suit ? n + 1 : n))

function node(parent: Node, state: Pick<Node, 'cards' | 'down' | 'up' | 'talon' | 'at'>, moves: Move[]): Node {
  const steps = parent.steps + 1
  let score = steps * 0.5 + state.talon.length * 1.5
  for (const d of state.down) score += d * (d + 7) * 0.5
  for (const u of state.up) score -= u
  return { ...state, parent, moves, steps, score }
}

/** Coda con davanti sempre la posizione col punteggio piu' basso. */
class Heap {
  #items: Node[] = []

  push(item: Node): void {
    const a = this.#items
    let i = a.push(item) - 1
    while (i > 0) {
      const above = (i - 1) >> 1
      if (a[above]!.score <= item.score) break
      a[i] = a[above]!
      i = above
    }
    a[i] = item
  }

  pop(): Node | undefined {
    const a = this.#items
    const first = a[0]
    const last = a.pop()
    if (!last || !a.length) return first
    let i = 0
    for (;;) {
      let child = 2 * i + 1
      if (child >= a.length) break
      if (child + 1 < a.length && a[child + 1]!.score < a[child]!.score) child++
      if (a[child]!.score >= last.score) break
      a[i] = a[child]!
      i = child
    }
    a[i] = last
    return first
  }
}
