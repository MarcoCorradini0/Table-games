import { describe, expect, it } from 'vitest'
import { computeStats, type PlayerStats } from './stats'
import { back, hand, newMatch, play } from './testing'
import type { Match } from './types'

const at = (createdAt: number, match: Match): Match => ({ ...match, createdAt })
/** Partita di una mano sola: vince il primo, gli altri escono con i punti indicati. */
const quick = (day: number, winner: string, others: Record<string, number>) =>
  at(day, play(newMatch([winner, ...Object.keys(others)], { limit: 50, maxReentries: 0 }), hand(winner, others)))

const of = (players: PlayerStats[], key: string) => players.find((p) => p.key === key)!

describe('statistiche', () => {
  it('senza partite finite è tutto vuoto', () => {
    const open = play(newMatch(['Anna', 'Luca']), hand('Anna', { Luca: 10 }))
    expect(computeStats([open])).toEqual({
      matches: 0, hands: 0, players: [], bestStreak: null, lowestWin: null, longest: null,
    })
  })

  it('conta mani, chiusure, punti presi, mancate aperture e rientri', () => {
    const m = play(newMatch(['Anna', 'Luca', 'Sara']),
      hand('Anna', { Luca: 'no', Sara: 10 }), hand('Sara', { Anna: 7, Luca: 20 }), back('Luca', 10),
      hand('Anna', { Luca: 95, Sara: 'no' }))
    const { players, hands, matches } = computeStats([m])
    expect([matches, hands]).toEqual([1, 3])
    expect(of(players, 'anna')).toMatchObject({ wins: 1, hands: 3, closed: 2, points: 7, notOpened: 0, reentries: 0 })
    // I punti presi prima del rientro restano nella media.
    expect(of(players, 'luca')).toMatchObject({ wins: 0, hands: 3, closed: 0, points: 215, notOpened: 1, reentries: 1 })
    expect(of(players, 'sara')).toMatchObject({ hands: 3, closed: 1, points: 110, notOpened: 1 })
  })

  it('la mano in cui uno è già fuori non conta per lui', () => {
    const m = play(newMatch(['Anna', 'Luca', 'Sara'], { limit: 50, maxReentries: 0 }),
      hand('Anna', { Luca: 60, Sara: 5 }), hand('Anna', { Sara: 60 }))
    expect(of(computeStats([m]).players, 'luca').hands).toBe(1)
  })

  it('lo stesso nome scritto diverso è la stessa persona, con l’ultima grafia', () => {
    const { players } = computeStats([quick(2, 'Nicolò', { Sara: 60 }), quick(1, 'nicolo', { Sara: 60 })])
    expect(players.map((p) => [p.name, p.wins])).toEqual([['Nicolò', 2], ['Sara', 0]])
  })

  it('ordina per vittorie, poi per percentuale', () => {
    const { players } = computeStats([
      quick(1, 'Anna', { Luca: 60 }), quick(2, 'Luca', { Anna: 60 }), quick(3, 'Sara', { Anna: 60 }), quick(4, 'Anna', { Luca: 60 }),
    ])
    expect(players.map((p) => p.name)).toEqual(['Anna', 'Sara', 'Luca'])
  })

  it('le vittorie di fila seguono le date, non l’ordine di salvataggio', () => {
    const { players, bestStreak } = computeStats([
      quick(4, 'Luca', { Anna: 60 }), quick(3, 'Anna', { Luca: 60 }), quick(2, 'Anna', { Luca: 60 }), quick(1, 'Luca', { Anna: 60 }),
    ])
    expect(of(players, 'anna')).toMatchObject({ streak: 0, bestStreak: 2 })
    expect(of(players, 'luca')).toMatchObject({ streak: 1, bestStreak: 1 })
    expect(bestStreak).toEqual({ name: 'Anna', wins: 2 })
  })

  it('testa a testa: chi arriva davanti, e a pari nessuno dei due', () => {
    const { players } = computeStats([quick(1, 'Anna', { Luca: 60, Sara: 70 }), quick(2, 'Anna', { Luca: 60, Sara: 60 })])
    expect(of(players, 'luca').rivals.find((r) => r.key === 'sara')).toMatchObject({ matches: 2, ahead: 1 })
    expect(of(players, 'sara').rivals.find((r) => r.key === 'luca')).toMatchObject({ matches: 2, ahead: 0 })
    expect(of(players, 'anna').rivals.every((r) => r.ahead === 2)).toBe(true)
  })

  it('primati: vittoria con meno punti e partita più lunga', () => {
    const long = at(9, play(newMatch(['Luca', 'Anna'], { limit: 50, maxReentries: 0 }),
      hand('Anna', { Luca: 8 }), hand('Luca', { Anna: 20 }), hand('Luca', { Anna: 40 })))
    const stats = computeStats([long, quick(1, 'Anna', { Luca: 60 })])
    expect(stats.lowestWin).toEqual({ name: 'Anna', points: 0 })
    expect(stats.longest).toEqual({ hands: 3, at: 9 })
    expect(stats.bestStreak).toBeNull()
  })
})
