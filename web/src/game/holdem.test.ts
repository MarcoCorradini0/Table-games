import { describe, expect, test } from 'vitest'
import { DECK, shuffled, type CardId } from './cards'
import { act, advance, blinds, countHand, handsToRise, isOver, isShowdown, missed, nextHand, noTournaments, options, potOf, sitDown, whatIf, type Action, type Tournament } from './holdem'
import { bestFive, describe as say, Rank, score } from './poker'

/** Carte scritte come "Ah Kd": p picche, c cuori, f fiori, q quadri. */
const cards = (text: string): CardId[] => text.split(' ').map((c) => 'pcfq'.indexOf(c.at(-1)!) * 13 + ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].indexOf(c.slice(0, -1)))
const rankOf = (text: string) => Math.floor(score(cards(text)) / 16 ** 5)
/** Un mazzo che comincia con queste carte. */
const stacked = (text: string) => { const first = cards(text); return [...first, ...DECK.filter((c) => !first.includes(c))] }
const fold: Action = { type: 'fold' }
const call: Action = { type: 'call' }
const raise = (to: number): Action => ({ type: 'raise', to })
const play = (t: Tournament, ...actions: Action[]) => actions.reduce(act, t)
const runOut = (t: Tournament) => { while (t.turn === null && !t.result) t = advance(t); return t }
const chips = (t: Tournament) => t.seats.map((s) => s.chips)
const total = (t: Tournament) => t.seats.reduce((a, s) => a + s.chips, 0) + (t.result ? 0 : potOf(t))
const withChips = (t: Tournament, ...amounts: number[]): Tournament => ({ ...t, seats: t.seats.map((s, i) => ({ ...s, chips: amounts[i]! - s.paid })) })

describe('il valore delle mani', () => {
  test.each([
    ['Ap Kp Qp Jp 10p 2c 3f', Rank.StraightFlush, 'scala reale'], ['5q 4q 3q 2q Aq Kc Kf', Rank.StraightFlush, 'scala colore al cinque'],
    ['9p 9c 9f 9q 2p 2c Af', Rank.Quads, 'poker di nove'], ['Kp Kc Kf 9q 9p 2c 2f', Rank.Full, 'full di re e nove'],
    ['Kp Kc Kf 9q 9p 9c 2f', Rank.Full, 'full di re e nove'], ['Ac 9c 7c 4c 2c Kp Kf', Rank.Flush, "colore all'asso"],
    ['Ap 2c 3f 4q 5p Kc Kf', Rank.Straight, 'scala al cinque'], ['10p Jc Qf Kq Ap 2c 2f', Rank.Straight, "scala all'asso"],
    ['Qp Qc Qf 9q 7p 2c 3f', Rank.Trips, 'tris di donne'], ['Kp Kc 7f 7q 3p 3c Af', Rank.TwoPair, 'doppia coppia, re e sette'],
    ['Jp Jc 9f 7q 3p 2c Af', Rank.Pair, 'coppia di fanti'], ['Ap Qc 9f 7q 5p 3c 2f', Rank.High, 'carta alta, asso'],
  ] as const)('%s', (text, rank, name) => {
    expect(rankOf(text)).toBe(rank)
    expect(say(score(cards(text)))).toBe(name)
    const five = bestFive(cards(text))
    expect(five).toHaveLength(5)
    expect(score(five)).toBe(score(cards(text)))
  })

  test('a parità di punto decidono le carte alte, poi si divide', () => {
    expect(score(cards('Ap Ac Kf 9q 7p 3c 2f'))).toBeGreaterThan(score(cards('Aq Af Qp 9c 7q 3p 2c')))
    expect(score(cards('Kp Kc 7f 7q Ap 3c 2f'))).toBeGreaterThan(score(cards('Kq Kf 7p 7c Qp 3q 2c')))
    expect(score(cards('Kp Kc 7f 7q Ap 6c 6f'))).toBe(score(cards('Kq Kf 7p 7c Ac 3q 2c')))
    // Fra non coppie il re-asso-due-tre-quattro non è una scala.
    expect(rankOf('Kp Ac 2f 3q 4p 9c 8f')).toBe(Rank.High)
  })
})

describe('i bui e i turni', () => {
  test('in quattro: bui dopo il mazziere, parla per primo chi segue, il buio grande puo rilanciare', () => {
    let t = sitDown(['a', 'b', 'c', 'd'], shuffled())
    expect(t.seats.map((s) => s.bet)).toEqual([0, 10, 20, 0])
    expect(t.turn).toBe(3)
    t = play(t, call, call, call)
    expect(t.turn).toBe(2)
    expect(options(t)).toEqual({ call: 0, canRaise: true, min: 40, max: 1500 })
    t = act(t, call)
    expect(t.turn).toBeNull()
    t = advance(t)
    expect([t.board.length, t.turn, potOf(t)]).toEqual([3, 1, 80])
  })

  test('ci si siede con le fiches scelte, bui compresi', () => {
    const t = sitDown(['a', 'b', 'c'], shuffled(), 0, 6000)
    expect(t.seats.map((s) => s.chips + s.bet)).toEqual([6000, 6000, 6000])
  })

  test('in due il mazziere mette il buio piccolo, parla per primo e dopo il flop per secondo', () => {
    let t = sitDown(['a', 'b'], shuffled())
    expect(t.seats.map((s) => s.bet)).toEqual([10, 20])
    expect(t.turn).toBe(0)
    t = advance(play(t, call, call))
    expect(t.turn).toBe(1)
  })

  test('i bui crescono ogni otto mani', () => {
    expect([blinds(1), blinds(8), blinds(9), blinds(999)]).toEqual([[10, 20], [10, 20], [15, 30], [1000, 2000]])
    expect([handsToRise(1), handsToRise(8), handsToRise(9)]).toEqual([8, 1, 8])
  })

  test('se passano tutti vince il buio grande, senza scoprire le carte', () => {
    const t = runOut(play(sitDown(['a', 'b', 'c'], shuffled()), fold, fold))
    expect(chips(t)).toEqual([1500, 1490, 1510])
    expect(t.result!.shown).toBe(false)
    expect(isShowdown(t)).toBe(false)
  })
})

describe('i rilanci', () => {
  test('almeno quanto il rilancio prima, mai piu di quello che si ha', () => {
    const t = act(sitDown(['a', 'b', 'c'], shuffled()), raise(60))
    expect(options(t).min).toBe(100)
    expect(() => act(t, raise(90))).toThrow()
    expect(() => act(t, raise(1501))).toThrow()
    expect(() => act(t, raise(110.5))).toThrow()
    expect(act(t, raise(1500)).seats[1]!.chips).toBe(0)
  })

  test('un tutto piu piccolo del rilancio minimo non riapre le puntate a chi ha gia parlato', () => {
    let t = withChips(sitDown(['a', 'b', 'c'], shuffled()), 1500, 130, 1500)
    t = play(t, raise(100), raise(130), call)
    expect(t.turn).toBe(0)
    expect(options(t)).toMatchObject({ call: 30, canRaise: false })
  })
})

describe('i piatti', () => {
  test('chi ha messo meno concorre solo per la sua parte, il resto torna indietro', () => {
    // a: coppia d'assi con 100, b: re con 300, c: donne con 900.
    const deck = stacked('Ap Ac Kp Kc Qp Qc 2f 3q 7f 8q 9f')
    let t = withChips(sitDown(['a', 'b', 'c'], deck), 100, 300, 900)
    t = runOut(play(t, raise(100), raise(300), call))
    expect(t.result!.pots).toEqual([{ amount: 300, winners: [0] }, { amount: 400, winners: [1] }])
    expect(chips(t)).toEqual([300, 400, 600])
  })

  test('le fiches non coperte non sono un piatto vinto', () => {
    let t = withChips(sitDown(['a', 'b'], stacked('2p 7c Kp Kc 3f 4q 9f Jq Qf')), 1500, 200)
    t = runOut(play(t, raise(1500), call))
    expect(t.result!.pots).toEqual([{ amount: 400, winners: [1] }])
    expect(chips(t)).toEqual([1300, 400])
  })

  test('a pari merito si divide e la fiche dispari va al primo dopo il mazziere', () => {
    let t = sitDown(['a', 'b', 'c'], stacked('2p 3c Ap Kc Aq Kf Ac Kp Qf Jq 9f'))
    t = play(t, raise(45), call, call)
    t = runOut(play(advance(t), raise(20), fold, fold))
    expect(t.result!.won).toEqual([0, 155, 0])
    let u = play(sitDown(['a', 'b', 'c'], stacked('2p 3c Ap Kc Aq Kf Ac Kp Qf Jq 9f')), raise(45), call, call)
    u = play(advance(u), raise(20), call, raise(65))
    u = play(u, call, call)
    while (!u.result) u = u.turn === null ? advance(u) : act(u, call)
    expect(u.result.pots).toEqual([{ amount: 330, winners: [1, 2] }])
    expect(u.result.won).toEqual([0, 165, 165])
  })
})

test('chi resta senza fiches esce, e con uno solo il torneo finisce', () => {
  let t = withChips(sitDown(['a', 'b', 'c'], stacked('2p 7c Ap Ac Kp Kc 3f 4q 9f Jq Qf')), 500, 900, 300)
  t = runOut(play(t, raise(500), raise(900), call))
  expect(chips(t)).toEqual([0, 1700, 0])
  t = nextHand(t, shuffled())
  expect(t.seats.map((s) => s.place)).toEqual([2, 1, 3])
  expect(isOver(t)).toBe(true)
})

describe('quando si lascia', () => {
  // Io ho due assi, Ugo due re, Gino due donne. In tavola esce il terzo asso.
  const deck = stacked('Ap Ac Kp Kc Qp Qc Af 7q 2p 9c 4f')
  const table = () => sitDown(['io', 'Ugo', 'Gino'], deck, 0)

  test('se gli altri vanno fino in fondo si sa come sarebbe finita', () => {
    let end = runOut(play(table(), fold, call, call))
    while (!end.result) end = runOut(play(end, call))
    expect(end.result!.shown).toBe(true)
    expect(missed(end)).toEqual([])
    expect(say(whatIf(end, 0).value)).toBe('tris di assi')
    expect(whatIf(end, 0).end).toBe('win')
  })

  test('se lasciano tutti si vedono lo stesso le carte che mancavano, ma non chi avrebbe vinto', () => {
    const end = runOut(play(table(), fold, fold))
    expect(end.board).toEqual([])
    expect(missed(end)).toEqual(cards('Af 7q 2p 9c 4f'))
    expect(say(whatIf(end, 0).value)).toBe('tris di assi')
    expect(whatIf(end, 0).end).toBeNull()
  })

  test('la mano conta come giocata, e quella vinta come vinta', () => {
    const left = countHand(noTournaments, runOut(play(table(), fold, fold)))
    expect(left).toEqual({ ...noTournaments, hands: 1 })
    const taken = countHand(left, runOut(play(table(), raise(100), fold, fold)))
    expect(taken).toMatchObject({ hands: 2, handsWon: 1, played: 0, bestHand: 0 })
    expect(taken.bestPot).toBeGreaterThan(0)
  })
})

test('duemila mani a caso: le fiches non si creano e non spariscono, e ogni torneo finisce', () => {
  let hands = 0
  while (hands < 2000) {
    const players = 2 + Math.floor(Math.random() * 5)
    let t = sitDown(['a', 'b', 'c', 'd', 'e', 'f'].slice(0, players), shuffled(), Math.floor(Math.random() * players))
    while (t.seats.filter((s) => s.place === null).length > 1) {
      for (let steps = 0; !t.result; steps++) {
        if (steps > 500) throw new Error('mano infinita')
        if (t.turn === null) t = advance(t)
        else {
          const o = options(t)
          const r = Math.random()
          t = act(t, r < 0.2 && o.call ? fold : r < 0.35 && o.canRaise ? raise(r < 0.23 ? o.max : Math.min(o.max, o.min + Math.floor(Math.random() * 100))) : call)
        }
        expect(total(t)).toBe(players * 1500)
        expect(Math.min(...chips(t))).toBeGreaterThanOrEqual(0)
      }
      expect(t.result!.won.reduce((a, b) => a + b, 0)).toBe(potOf(t))
      t = nextHand(t, shuffled())
      hands++
    }
    expect(t.seats.map((s) => s.place).sort()).toEqual(Array.from({ length: players }, (_, i) => i + 1))
  }
})
