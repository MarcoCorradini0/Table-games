import { compareRank, timeline, type MatchState } from './scala40'
import type { Match, PlayerId } from './types'

export interface Rival {
  key: string
  name: string
  /** Partite finite giocate insieme. */
  matches: number
  /** Quante volte e' arrivato davanti a questo avversario. */
  ahead: number
}

export interface PlayerStats {
  /** Riconosce la stessa persona da una partita all'altra: il nome, senza maiuscole ne' accenti. */
  key: string
  name: string
  matches: number
  wins: number
  hands: number
  closed: number
  /** Tutti i punti presi nelle mani, anche quelli cancellati da un rientro. */
  points: number
  notOpened: number
  reentries: number
  /** Vittorie di fila: in corso e la serie migliore. */
  streak: number
  bestStreak: number
  rivals: Rival[]
}

export interface Stats {
  matches: number
  hands: number
  /** Dal piu' vincente in giu'. */
  players: PlayerStats[]
  bestStreak: { name: string; wins: number } | null
  lowestWin: { name: string; points: number } | null
  longest: { hands: number; at: number } | null
}

export const playerKey = (name: string): string =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('it')

/** Contano solo le partite finite. */
export function computeStats(matches: readonly Match[]): Stats {
  const finished = matches
    .map((match) => ({ match, end: timeline(match).at(-1) }))
    .filter((g): g is { match: Match; end: MatchState } => (g.end?.winner ?? null) !== null)
    .sort((a, b) => a.match.createdAt - b.match.createdAt)

  const people = new Map<string, PlayerStats>()
  const stats: Stats = {
    matches: finished.length, hands: 0, players: [], bestStreak: null, lowestWin: null, longest: null,
  }

  for (const { match, end } of finished) {
    const seats = new Map<PlayerId, PlayerStats>()
    for (const { id, name } of match.players) {
      const key = playerKey(name)
      const person = people.get(key) ?? {
        key, name, matches: 0, wins: 0, hands: 0, closed: 0, points: 0,
        notOpened: 0, reentries: 0, streak: 0, bestStreak: 0, rivals: [],
      }
      person.name = name // l'ultimo modo in cui e' stato scritto
      person.matches++
      person.reentries += end.reentries[id]!
      people.set(key, person)
      seats.set(id, person)
    }

    for (const event of match.events) {
      if (event.type !== 'hand') continue
      const closer = seats.get(event.closer)!
      closer.hands++
      closer.closed++
      for (const [id, score] of Object.entries(event.scores)) {
        const person = seats.get(id)!
        person.hands++
        person.points += score.points
        if (!score.opened) person.notOpened++
      }
    }

    for (const [id, person] of seats) {
      if (id === end.winner) {
        person.wins++
        person.streak++
        person.bestStreak = Math.max(person.bestStreak, person.streak)
        if (person.streak > (stats.bestStreak?.wins ?? 1)) stats.bestStreak = { name: person.name, wins: person.streak }
        const points = end.totals[id]!
        if (points < (stats.lowestWin?.points ?? Infinity)) stats.lowestWin = { name: person.name, points }
      } else {
        person.streak = 0
      }
      for (const [otherId, other] of seats) {
        if (otherId === id) continue
        let rival = person.rivals.find((r) => r.key === other.key)
        if (!rival) person.rivals.push(rival = { key: other.key, name: other.name, matches: 0, ahead: 0 })
        rival.name = other.name
        rival.matches++
        if (compareRank(end, id, otherId) < 0) rival.ahead++
      }
    }

    stats.hands += end.handsPlayed
    if (end.handsPlayed > (stats.longest?.hands ?? 0)) stats.longest = { hands: end.handsPlayed, at: match.createdAt }
  }

  const rate = (p: PlayerStats) => p.wins / p.matches
  stats.players = [...people.values()].sort((a, b) =>
    b.wins - a.wins || rate(b) - rate(a) || a.name.localeCompare(b.name, 'it'))
  for (const person of stats.players) person.rivals.sort((a, b) => b.matches - a.matches || a.name.localeCompare(b.name, 'it'))
  return stats
}
