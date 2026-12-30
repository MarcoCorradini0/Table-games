import type { Style } from './game/bot'
import { noTournaments, type PokerTally, type Stack, type Tournament } from './game/holdem'
import { isWon, noGames, replay, type Draw, type Game, type Tally } from './game/klondike'
import { currentState } from './game/scala40'
import type { Match } from './game/types'

// Il vecchio nome dell'app: non va cambiato, o le partite già salvate non si trovano più.
const KEY = 'segnapunti'
const BACKUP_KEY = 'segnapunti-illeggibile'

export interface Saved {
  version: 1
  matches: Match[]
  /** Nomi già usati, dal più recente. */
  names: string[]
  limit: number
  maxReentries: number | null
}

const empty = (): Saved => ({ version: 1, matches: [], names: [], limit: 101, maxReentries: 1 })

/** Rigioca la partita: se i dati sono rovinati lancia un errore e la partita viene scartata. */
function isPlayable(match: Match): boolean {
  try {
    currentState(match)
    return true
  } catch {
    return false
  }
}

export function load(): Saved {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
    if (raw === null) return empty()
    const data = JSON.parse(raw) as Saved
    if (data.version === 1 && Array.isArray(data.matches)) {
      const matches = data.matches.filter(isPlayable)
      if (matches.length < data.matches.length) localStorage.setItem(BACKUP_KEY, raw)
      return { ...empty(), ...data, matches }
    }
  } catch { /* testo rovinato o memoria non disponibile: si continua qui sotto */ }
  // Non buttiamo via niente: una copia resta sul telefono e si riparte da vuoto.
  try { if (raw !== null) localStorage.setItem(BACKUP_KEY, raw) } catch { /* memoria non disponibile */ }
  return empty()
}

/** false = il telefono non sta salvando (memoria piena o navigazione privata). */
export const save = (data: Saved): boolean => write(KEY, data)

function write(key: string, data: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

/** Il solitario sta per conto suo: non c'entra con le partite di famiglia e non finisce nei link. */
const SOLITAIRE_KEY = 'scaletta-solitario'

export interface SavedSolitaire {
  version: 1
  /** Quante carte si pescano nella prossima partita. */
  draw: Draw
  game: Game | null
  tallies: Record<Draw, Tally>
}

export function loadSolitaire(): SavedSolitaire {
  const fresh: SavedSolitaire = { version: 1, draw: 1, game: null, tallies: { 1: noGames, 3: noGames } }
  try {
    const data = JSON.parse(localStorage.getItem(SOLITAIRE_KEY) ?? 'null') as SavedSolitaire | null
    if (data?.version !== 1) return fresh
    const saved = { ...fresh, ...data }
    // Una partita finita o illeggibile non si riprende: i numeri però restano.
    try { if (saved.game && isWon(replay(saved.game))) saved.game = null } catch { saved.game = null }
    return saved
  } catch {
    return fresh
  }
}

export const saveSolitaire = (data: SavedSolitaire): boolean => write(SOLITAIRE_KEY, data)

const POKER_KEY = 'scaletta-poker'

export interface SavedPoker {
  version: 1
  /** Quanti avversari nel prossimo torneo. */
  rivals: 1 | 3 | 5
  /** Con quante fiches si comincia. */
  stack: Stack
  table: Tournament | null
  /** Come giocano gli avversari al tavolo, dal posto 1 in poi. */
  styles: Style[]
  tally: PokerTally
}

export function loadPoker(): SavedPoker {
  const fresh: SavedPoker = { version: 1, rivals: 3, stack: 3000, table: null, styles: [], tally: noTournaments }
  try {
    const data = JSON.parse(localStorage.getItem(POKER_KEY) ?? 'null') as SavedPoker | null
    // I numeri aggiunti dopo partono da zero, quelli già salvati restano.
    return data?.version === 1 ? { ...fresh, ...data, tally: { ...noTournaments, ...data.tally } } : fresh
  } catch {
    return fresh
  }
}

export const savePoker = (data: SavedPoker): boolean => write(POKER_KEY, data)

/** Avvisa se un'altra scheda aperta ha cambiato i dati. */
export function onExternalChange(callback: (data: Saved) => void): void {
  addEventListener('storage', (e) => { if (e.key === KEY) callback(load()) })
}
