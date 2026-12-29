import { describe, expect, it } from 'vitest'
import {
  RuleError, activePlayers, correctHand, currentState, pendingPlayers, record, standings, turn, undoLast,
} from './scala40'
import type { GameEvent, HandEvent, Match, Rules } from './types'

let n = 0
const newId = () => `e${++n}`

function newMatch(names: string[], rules: Partial<Rules> = {}, firstDealer = names[0]!): Match {
  return {
    id: 'm', game: 'scala40', createdAt: 0, firstDealer, events: [],
    players: names.map((name) => ({ id: name, name })),
    rules: { limit: 101, maxReentries: 1, notOpenedPoints: 100, ...rules },
  }
}
/** hand('A', { B: 12, C: 'no' }): A chiude, B paga 12, C non ha aperto. */
function hand(closer: string, points: Record<string, number | 'no'>, id = newId()): HandEvent {
  const scores = Object.fromEntries(Object.entries(points).map(([player, p]) =>
    [player, p === 'no' ? { points: 100, opened: false } : { points: p, opened: true }]))
  return { type: 'hand', id, at: 0, closer, scores }
}
const back = (player: string, points: number): GameEvent =>
  ({ type: 'reentry', id: newId(), at: 0, player, points })
const stay = (player: string): GameEvent => ({ type: 'stayOut', id: newId(), at: 0, player })
const play = (match: Match, ...events: GameEvent[]) => events.reduce(record, match)

describe('punti', () => {
  it('chi chiude fa 0, gli altri sommano, chi non apre paga 100', () => {
    const m = play(newMatch(['A', 'B', 'C'], { limit: 201 }), hand('A', { B: 12, C: 'no' }), hand('B', { A: 7, C: 30 }))
    expect(currentState(m).totals).toEqual({ A: 7, B: 12, C: 130 })
  })

  it.each([
    ['zero punti a chi non ha chiuso', hand('A', { B: 0, C: 5 })],
    ['punti troppo alti', hand('A', { B: 201, C: 5 })],
    ['punti con la virgola', hand('A', { B: 1.5, C: 5 })],
    ['manca un giocatore', hand('A', { B: 5 })],
    ['punti anche a chi ha chiuso', hand('A', { A: 5, B: 5 })],
    ['chiude uno che non esiste', hand('X', { A: 5, B: 5 })],
  ])('rifiuta: %s', (_, bad) => {
    expect(() => record(newMatch(['A', 'B', 'C']), bad)).toThrow(RuleError)
  })
})

describe('uscita e rientro', () => {
  it('si esce arrivando al limite preciso, non un punto prima', () => {
    const at100 = play(newMatch(['A', 'B', 'C']), hand('A', { B: 'no', C: 5 }))
    expect(currentState(at100).status['B']).toBe('in')
    expect(currentState(play(at100, hand('A', { B: 1, C: 5 }))).status['B']).toBe('deciding')
  })

  it('chi rientra riparte con i punti scritti al tavolo', () => {
    const m = play(newMatch(['A', 'B', 'C']), hand('A', { B: 'no', C: 40 }), hand('A', { B: 10, C: 5 }), back('B', 45))
    const s = currentState(m)
    expect(s.totals).toEqual({ A: 0, B: 45, C: 45 })
    expect(s.status['B']).toBe('in')
  })

  it('non si segna una mano finché chi è uscito non ha deciso', () => {
    const m = play(newMatch(['A', 'B', 'C']), hand('A', { B: 'no', C: 5 }), hand('A', { B: 10, C: 5 }))
    expect(pendingPlayers(m, currentState(m))).toEqual(['B'])
    expect(() => record(m, hand('A', { C: 5 }))).toThrow(RuleError)
  })

  it('finiti i rientri si è fuori senza altre domande', () => {
    const m = play(newMatch(['A', 'B', 'C']),
      hand('A', { B: 'no', C: 5 }), hand('A', { B: 10, C: 5 }), back('B', 90), hand('A', { B: 20, C: 5 }))
    expect(currentState(m).status['B']).toBe('out')
    expect(currentState(m).winner).toBeNull()
  })

  it('zero rientri: fuori subito; senza limite: si può sempre rientrare', () => {
    const none = play(newMatch(['A', 'B', 'C'], { maxReentries: 0, limit: 50 }), hand('A', { B: 60, C: 5 }))
    expect(currentState(none).status['B']).toBe('out')
    let many = newMatch(['A', 'B', 'C'], { maxReentries: null, limit: 50 })
    for (let i = 0; i < 5; i++) many = play(many, hand('A', { B: 60, C: 1 }), back('B', 0))
    expect(currentState(many).reentries['B']).toBe(5)
  })

  it('non si rientra al limite o sopra', () => {
    const m = play(newMatch(['A', 'B', 'C'], { limit: 50 }), hand('A', { B: 60, C: 5 }))
    expect(() => record(m, back('B', 50))).toThrow(RuleError)
    expect(() => record(m, back('C', 10))).toThrow(RuleError)
  })
})

describe('fine partita', () => {
  it('restano in due e uno esce: vince l’altro, anche se c’erano rientri', () => {
    const m = play(newMatch(['A', 'B']), hand('A', { B: 'no' }), hand('A', { B: 1 }))
    expect(currentState(m).winner).toBe('A')
    expect(currentState(m).status['B']).toBe('out')
    expect(() => record(m, back('B', 0))).toThrow(RuleError)
  })

  it('escono tutti insieme tranne uno: vince quello rimasto', () => {
    const m = play(newMatch(['A', 'B', 'C'], { limit: 50 }), hand('C', { A: 'no', B: 60 }))
    expect(currentState(m).winner).toBe('C')
    expect(standings(m, currentState(m))).toEqual(['C', 'B', 'A'])
  })

  it('in classifica chi esce dopo sta più in alto', () => {
    const m = play(newMatch(['A', 'B', 'C'], { limit: 50, maxReentries: 0 }), hand('A', { B: 60, C: 5 }), hand('A', { C: 90 }))
    expect(standings(m, currentState(m))).toEqual(['A', 'C', 'B'])
  })
})

describe('turni', () => {
  it('il mazzo gira in senso orario e inizia chi viene dopo', () => {
    let m = newMatch(['A', 'B', 'C'], { limit: 1000 }, 'B')
    const seen = []
    for (let i = 0; i < 4; i++) {
      seen.push(turn(m, currentState(m)))
      m = play(m, hand('A', { B: 1, C: 1 }))
    }
    expect(seen.map((t) => t.dealer + t.starter)).toEqual(['BC', 'CA', 'AB', 'BC'])
  })

  it('chi è fuori viene saltato, chi rientra torna al suo posto', () => {
    const start = newMatch(['A', 'B', 'C', 'D'], { limit: 50 })
    const out = play(start, hand('A', { B: 60, C: 1, D: 1 }))
    expect(turn(out, currentState(play(out, stay('B'))))).toEqual({ dealer: 'C', starter: 'D' })
    expect(turn(out, currentState(play(out, back('B', 1))))).toEqual({ dealer: 'B', starter: 'C' })
  })
})

describe('correzioni', () => {
  it('correggere una mano ricalcola i totali senza perdere le altre', () => {
    const m = play(newMatch(['A', 'B', 'C']), hand('A', { B: 10, C: 5 }, 'x'), hand('B', { A: 3, C: 5 }))
    const fixed = correctHand(m, hand('A', { B: 20, C: 5 }, 'x'))
    expect(fixed.lostHands).toBe(0)
    expect(currentState(fixed.match).totals).toEqual({ A: 3, B: 20, C: 10 })
  })

  it('se non era davvero uscito, il rientro sparisce e le mani dopo restano', () => {
    const m = play(newMatch(['A', 'B', 'C'], { limit: 50 }), hand('A', { B: 60, C: 5 }, 'x'), back('B', 5), hand('A', { B: 7, C: 5 }))
    const fixed = correctHand(m, hand('A', { B: 6, C: 5 }, 'x'))
    expect(fixed.lostHands).toBe(0)
    expect(currentState(fixed.match).totals).toEqual({ A: 0, B: 13, C: 10 })
    expect(currentState(fixed.match).reentries['B']).toBe(0)
  })

  it('se cambia chi era in gioco, dice quante mani vanno risegnate', () => {
    const m = play(newMatch(['A', 'B', 'C'], { limit: 50 }),
      hand('A', { B: 6, C: 5 }, 'x'), hand('A', { B: 7, C: 5 }), hand('A', { B: 7, C: 5 }))
    const fixed = correctHand(m, hand('A', { B: 60, C: 5 }, 'x'))
    expect(fixed.lostHands).toBe(2)
    expect(pendingPlayers(m, currentState(fixed.match))).toEqual(['B'])
  })

  it('una correzione può riaprire una partita finita', () => {
    const m = play(newMatch(['A', 'B'], { limit: 50 }), hand('A', { B: 60 }, 'x'))
    const fixed = correctHand(m, hand('A', { B: 6 }, 'x'))
    expect(currentState(fixed.match).winner).toBeNull()
    expect(activePlayers(m, currentState(fixed.match))).toEqual(['A', 'B'])
  })

  it('annulla toglie solo l’ultima cosa segnata', () => {
    const m = play(newMatch(['A', 'B', 'C'], { limit: 50 }), hand('A', { B: 60, C: 5 }), stay('B'))
    expect(pendingPlayers(m, currentState(undoLast(m)))).toEqual(['B'])
  })
})
