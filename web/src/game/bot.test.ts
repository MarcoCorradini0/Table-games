import { expect, test } from 'vitest'
import { DECK } from './cards'
import { decide, viewOf } from './bot'
import { act, advance, nextHand, options, sitDown, type Action, type Tournament } from './holdem'

/** Caso ripetibile: i test danno sempre lo stesso risultato. */
function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}
const deckFrom = (random: () => number) => DECK.map((c) => [random(), c] as const).sort((a, b) => a[0] - b[0]).map(([, c]) => c)
type Player = (t: Tournament, random: () => number) => Action
const bot: Player = (t, random) => decide(viewOf(t, t.turn!), { loose: 1, bold: 1 }, random, 120)
const caller: Player = () => ({ type: 'call' })
const shover: Player = (t) => { const o = options(t); return o.canRaise ? { type: 'raise', to: o.max } : { type: 'call' } }

function winner(players: Player[], random: () => number, dealer: number): number {
  let t = sitDown(players.map((_, i) => `${i}`), deckFrom(random), dealer)
  for (;;) {
    while (!t.result) t = t.turn === null ? advance(t) : act(t, players[t.turn]!(t, random))
    t = nextHand(t, deckFrom(random))
    const first = t.seats.findIndex((s) => s.place === 1)
    if (first >= 0) return first
  }
}

test('vede solo le sue carte: niente mazzo, niente carte degli altri', () => {
  const t = sitDown(['a', 'b', 'c'], deckFrom(seeded(1)))
  const view = viewOf(t, 1)
  expect(view.deck).toEqual([])
  expect(view.seats.map((s) => s.cards.length)).toEqual([0, 2, 0])
  expect(JSON.stringify({ ...view, seats: view.seats.map((s, i) => (i === 1 ? null : s)) })).not.toContain(JSON.stringify(t.seats[0]!.cards))
})

test('cinque avversari finiscono sempre il torneo con mosse valide', () => {
  const random = seeded(7)
  // act() lancia un errore se la mossa non è permessa.
  for (let i = 0; i < 6; i++) expect(winner([bot, bot, bot, bot, bot, bot], random, i)).toBeGreaterThanOrEqual(0)
})

test('mai lasciare quando restare e gratis', () => {
  const random = seeded(3)
  for (let i = 0; i < 40; i++) {
    let t = sitDown(['a', 'b'], deckFrom(random))
    while (!t.result) {
      const free = t.turn !== null && options(t).call === 0
      const action = t.turn === null ? null : bot(t, random)
      if (free) expect(action!.type).not.toBe('fold')
      t = action ? act(t, action) : advance(t)
    }
  }
})

test.each([['chi vede sempre', caller, 60, 0.75], ['chi mette tutto a ogni mano', shover, 300, 0.54]] as const)('batte %s', (_, rival, games, atLeast) => {
  const random = seeded(11)
  let won = 0
  for (let i = 0; i < games; i++) if (winner([bot, rival], random, i % 2) === 0) won++
  expect(won / games).toBeGreaterThan(atLeast)
}, 30_000)

/** Il posto 0 apre, il posto 1 rilancia a `to`, il posto 2 lascia: tocca di nuovo al posto 0, con 3000 fiches. */
function reraised(mine: number[], to: number, random: () => number): Tournament {
  const t = sitDown(['a', 'b', 'c'], [...mine, ...deckFrom(random).filter((c) => !mine.includes(c))], 0, 3000)
  const actions: Action[] = [{ type: 'raise', to: 50 }, { type: 'raise', to }, { type: 'fold' }]
  return viewOf(actions.reduce(act, t), 0)
}

test('con tante fiches davanti non rischia tutto con carte deboli, con due assi si', () => {
  const random = seeded(5)
  const [queenSix, aces] = [[50, 5], [0, 13]]
  for (let i = 0; i < 40; i++) {
    expect(decide(reraised(queenSix, 160, random), { loose: 1.2, bold: 1.3 }, random)).not.toEqual({ type: 'raise', to: 3000 })
    expect(decide(reraised(queenSix, 3000, random), { loose: 1.2, bold: 1.3 }, random)).toEqual({ type: 'fold' })
    expect(decide(reraised(aces, 3000, random), { loose: 1, bold: 1 }, random)).toEqual({ type: 'call' })
  }
})
