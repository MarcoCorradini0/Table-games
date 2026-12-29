import { describe, expect, test } from 'vitest'
import { DECK, shuffled } from './cards'
import {
  abandoned, began, bestMove, canFinish, DRAW, finishingMove, FOUNDATION, isWon, noGames, play, replay, start, STOCK,
  WASTE, won, type Draw, type Table,
} from './klondike'
import { solve, winnableDeal } from './solver'

const [picche, cuori, fiori] = [0, 13, 26]
const [A, DUE, TRE, FANTE, DONNA, RE] = [0, 1, 2, 10, 11, 12]
const cardsIn = (t: Table) =>
  t.stock.length + t.waste.length + t.up.reduce((a, b) => a + b, 0) + t.columns.reduce((a, c) => a + c.cards.length, 0)

/** Un tavolo quasi vuoto, con solo quello che serve alla prova. */
const table = (change: Partial<Table> & { cols?: { cards: number[]; down?: number }[] }): Table => ({
  draw: 1, stock: [], waste: [], up: [0, 0, 0, 0], ...change,
  columns: Array.from({ length: 7 }, (_, i) => ({ cards: change.cols?.[i]?.cards ?? [], down: change.cols?.[i]?.down ?? 0 })),
})

describe('il tavolo', () => {
  test('sette colonne da 1 a 7 carte, solo l ultima scoperta, 24 nel mazzo', () => {
    const t = start(DECK, 1)
    expect(t.columns.map((c) => [c.cards.length, c.down])).toEqual([1, 2, 3, 4, 5, 6, 7].map((n) => [n, n - 1]))
    expect(t.stock).toHaveLength(24)
    expect(() => start([...DECK.slice(1), 5], 1)).toThrow()
  })

  test.each([[1, 24], [3, 8]] as [Draw, number][])('pescando %i alla volta il mazzo finisce, si rigira e torna uguale', (draw, times) => {
    const first = start(shuffled(), draw)
    let t = first
    for (let i = 0; i < times; i++) t = play(t, DRAW)
    expect(t.stock).toHaveLength(0)
    expect(play(t, DRAW)).toEqual(first)
  })

  test('mazzo e scarti vuoti: non si pesca', () => { expect(() => play(table({}), DRAW)).toThrow() })
})

describe('le mosse', () => {
  test('in colonna si scende di uno e si alterna il colore; sul vuoto solo un re', () => {
    const t = table({ cols: [{ cards: [picche + DONNA] }, { cards: [cuori + FANTE] }, { cards: [fiori + FANTE] }, { cards: [cuori + RE] }] })
    expect(play(t, [1, 0, 1]).columns[0]!.cards).toEqual([picche + DONNA, cuori + FANTE])
    expect(() => play(t, [2, 0, 1])).toThrow()
    expect(() => play(t, [1, 5, 1])).toThrow()
    expect(play(t, [3, 5, 1]).columns[5]!.cards).toEqual([cuori + RE])
  })

  test('si sposta una scala intera e la carta coperta sotto si volta', () => {
    const t = table({ cols: [{ cards: [5, 6, cuori + DONNA, picche + FANTE], down: 2 }, { cards: [fiori + RE] }] })
    const after = play(t, [0, 1, 2])
    expect(after.columns[0]).toEqual({ cards: [5, 6], down: 1 })
    expect(after.columns[1]!.cards).toEqual([fiori + RE, cuori + DONNA, picche + FANTE])
    expect(() => play(t, [0, 1, 3])).toThrow()
  })

  test('in cima si sale dall asso, un seme per posto, e si puo tornare indietro', () => {
    const t = table({ waste: [picche + A], cols: [{ cards: [picche + DUE] }, { cards: [cuori + TRE] }] })
    expect(() => play(t, [0, FOUNDATION, 1])).toThrow()
    expect(() => play(t, [WASTE, FOUNDATION + 1, 1])).toThrow()
    const up = play(play(t, [WASTE, FOUNDATION, 1]), [0, FOUNDATION, 1])
    expect(up.up).toEqual([2, 0, 0, 0])
    expect(play(up, [FOUNDATION, 1, 1]).columns[1]!.cards).toEqual([cuori + TRE, picche + DUE])
  })

  test('toccando una carta: prima in cima, poi su una colonna; un re gia in fondo resta li', () => {
    const t = table({ up: [1, 0, 0, 0], cols: [{ cards: [picche + DUE] }, { cards: [cuori + TRE] }, { cards: [cuori + RE] }] })
    expect(bestMove(t, 0, 1)).toEqual([0, FOUNDATION, 1])
    expect(bestMove({ ...t, up: [0, 0, 0, 0] }, 0, 1)).toEqual([0, 1, 1])
    expect(bestMove(t, 2, 1)).toBeNull()
    expect(bestMove(t, STOCK, 1)).toBeNull()
  })
})

describe('dall inizio alla fine', () => {
  test.each([1, 3] as Draw[])('ogni partita distribuita si vince davvero, pescando %i', (draw) => {
    for (let i = 0; i < 25; i++) {
      const deal = winnableDeal(draw)
      let t = start(deal, draw)
      for (const move of solve(t, 3000)!) {
        t = play(t, move)
        expect(cardsIn(t)).toBe(52)
      }
      expect(isWon(t)).toBe(true)
    }
  })

  test('quando non ci sono piu carte coperte si completa da solo', () => {
    for (let i = 0; i < 25; i++) {
      let t = start(winnableDeal(1), 1)
      for (const move of solve(t, 3000)!) if (!canFinish(t)) t = play(t, move)
      for (let n = 0; n < 1000 && !isWon(t); n++) t = play(t, finishingMove(t))
      expect(isWon(t)).toBe(true)
      expect(canFinish(t)).toBe(false)
    }
  })

  test('annullare e togliere l ultima mossa', () => {
    const deal = winnableDeal(1)
    const moves = solve(start(deal, 1), 3000)!
    const game = { deal, draw: 1 as Draw, moves, seconds: 0, counted: true }
    expect(isWon(replay(game))).toBe(true)
    expect(replay({ ...game, moves: [] })).toEqual(start(deal, 1))
    expect(replay({ ...game, moves: moves.slice(0, -1) }).up.reduce((a, b) => a + b, 0)).toBe(51)
  })
})

test('i numeri: giocate, vinte, serie e tempo migliore', () => {
  let r = won(began(noGames), 200)
  r = won(began(r), 150)
  r = abandoned(began(r))
  r = won(began(r), 300)
  expect(r).toEqual({ played: 4, won: 3, streak: 1, bestStreak: 2, bestSeconds: 150 })
})
