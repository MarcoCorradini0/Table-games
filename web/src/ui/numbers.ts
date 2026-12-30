import type { PokerTally } from '../game/holdem'
import type { Tally } from '../game/klondike'
import { describe } from '../game/poker'
import { chips, clock, percent } from './format'

/** I numeri dei giochi da soli, pronti da leggere: gli stessi nelle statistiche e a fine partita. */
export type Row = readonly [name: string, value: string | number]

export const solitaireRows = (t: Tally): Row[] => [
  ['Vittorie', `${t.won} su ${t.played}`],
  ['Percentuale', percent(t.won, t.played)],
  ['Vinte di fila', t.streak],
  ['Record di fila', t.bestStreak],
  ['Tempo migliore', t.bestSeconds === null ? '–' : clock(t.bestSeconds)],
]

export const handRows = (t: PokerTally): Row[] => [
  ['Mani vinte', `${t.handsWon} su ${t.hands}`],
  ['Percentuale', percent(t.handsWon, t.hands)],
  ['Piatto più grande', t.bestPot ? chips(t.bestPot) : '–'],
  ['Mano migliore', t.bestHand ? describe(t.bestHand) : '–'],
]

export const tournamentRows = (t: PokerTally): Row[] => [
  ['Tornei vinti', `${t.won} su ${t.played}`],
  ['Percentuale', percent(t.won, t.played)],
  ['Vinti di fila', t.streak],
  ['Record di fila', t.bestStreak],
]
