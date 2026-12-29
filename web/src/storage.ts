import { isWon, noGames, replay, type Draw, type Game, type Tally } from './game/klondike'
import { currentState } from './game/scala40'
import type { Match } from './game/types'

// Il vecchio nome dell'app: non va cambiato, o le partite gia' salvate non si trovano piu'.
const KEY = 'segnapunti'
const BACKUP_KEY = 'segnapunti-illeggibile'

export interface Saved {
  version: 1
  matches: Match[]
  /** Nomi gia' usati, dal piu' recente. */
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
    if (data.version !== 1 || !Array.isArray(data.matches)) throw new Error('formato sconosciuto')
    const matches = data.matches.filter(isPlayable)
    if (matches.length < data.matches.length) localStorage.setItem(BACKUP_KEY, raw)
    return { ...empty(), ...data, matches }
  } catch {
    // Non buttiamo via niente: una copia resta sul telefono e si riparte da vuoto.
    try { if (raw !== null) localStorage.setItem(BACKUP_KEY, raw) } catch { /* memoria non disponibile */ }
    return empty()
  }
}

/** false = il telefono non sta salvando (memoria piena o navigazione privata). */
export function save(data: Saved): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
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
    // Una partita finita o illeggibile non si riprende: i numeri pero' restano.
    try { if (saved.game && isWon(replay(saved.game))) saved.game = null } catch { saved.game = null }
    return saved
  } catch {
    return fresh
  }
}

export function saveSolitaire(data: SavedSolitaire): boolean {
  try {
    localStorage.setItem(SOLITAIRE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

/** Avvisa se un'altra scheda aperta ha cambiato i dati. */
export function onExternalChange(callback: (data: Saved) => void): void {
  addEventListener('storage', (e) => { if (e.key === KEY) callback(load()) })
}
