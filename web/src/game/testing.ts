/** Aiuti per i test: nella pagina non finiscono. */
import { record } from './scala40'
import type { GameEvent, HandEvent, Match, Rules } from './types'

let n = 0
const newId = () => `e${++n}`

export function newMatch(names: string[], rules: Partial<Rules> = {}, firstDealer = names[0]!): Match {
  return {
    id: 'm', game: 'scala40', createdAt: 0, firstDealer, events: [],
    players: names.map((name) => ({ id: name, name })),
    rules: { limit: 101, maxReentries: 1, notOpenedPoints: 100, ...rules },
  }
}
/** hand('A', { B: 12, C: 'no' }): A chiude, B paga 12, C non ha aperto. */
export function hand(closer: string, points: Record<string, number | 'no'>, id = newId()): HandEvent {
  const scores = Object.fromEntries(Object.entries(points).map(([player, p]) =>
    [player, p === 'no' ? { points: 100, opened: false } : { points: p, opened: true }]))
  return { type: 'hand', id, at: 0, closer, scores }
}
export const back = (player: string, points: number): GameEvent =>
  ({ type: 'reentry', id: newId(), at: 0, player, points })
export const stay = (player: string): GameEvent => ({ type: 'stayOut', id: newId(), at: 0, player })
export const play = (match: Match, ...events: GameEvent[]) => events.reduce(record, match)
