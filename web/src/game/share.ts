import { MAX_PLAYERS, MIN_PLAYERS, currentState } from './scala40'
import { playerKey } from './stats'
import type { GameEvent, HandScore, Match } from './types'

/**
 * Il formato con cui le partite escono dal telefono: tutte dentro un link, una o cento che siano.
 * Lo stesso testo potrà riempire un database.
 * Quello che arriva da fuori può essere rovinato o scritto apposta per far danni: si accettano
 * solo numeri e nomi nei limiti, e la partita viene rigiocata con le regole prima di tenerla.
 */
export class ShareError extends Error {}

const FORMAT = 1
const MAX_NAME = 16
const MAX_EVENTS = 1000
/** Una partita occupa circa 140 caratteri: 200 partite ne fanno 27.000. */
const MAX_LINK = 500_000
const MAX_UNPACKED = 5_000_000
const MAX_MATCHES = 5000
/** Oltre questa lunghezza un messaggio WhatsApp (65.536 caratteri) rischia di non contenerlo. */
export const LONG_LINK = 64_000

/** Punti di una mano, per posto: numero, 'x' = non ha aperto, null = ha chiuso o era fuori. */
type Cell = number | 'x' | null

export function pack(match: Match): unknown[] {
  const seat = (id: string) => match.players.findIndex((p) => p.id === id)
  const events = match.events.map((e) => {
    const seconds = Math.max(0, Math.floor((e.at - match.createdAt) / 1000))
    if (e.type === 'reentry') return [seconds, 'r', seat(e.player), e.points]
    if (e.type === 'stayOut') return [seconds, 'f', seat(e.player)]
    const cells = match.players.map(({ id }): Cell => {
      const score = e.scores[id]
      return score ? (score.opened ? score.points : 'x') : null
    })
    return [seconds, seat(e.closer), ...cells]
  })
  const { limit, maxReentries, notOpenedPoints } = match.rules
  return [
    FORMAT, match.id, match.createdAt, limit, maxReentries, notOpenedPoints,
    seat(match.firstDealer), match.players.map((p) => p.name), events,
  ]
}

function list(value: unknown, max: number): unknown[] {
  if (!Array.isArray(value) || value.length > max) throw new ShareError('elenco non valido')
  return value
}

function int(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new ShareError('numero non valido')
  }
  return value
}

export function unpack(data: unknown): Match {
  const [format, id, created, limit, reentries, notOpened, dealer, rawNames, rawEvents] = list(data, 9)
  if (format !== FORMAT) throw new ShareError('formato sconosciuto')
  if (typeof id !== 'string' || !/^[a-z0-9]{1,40}$/i.test(id)) throw new ShareError('partita non valida')

  const names = list(rawNames, MAX_PLAYERS).map((name) => {
    if (typeof name !== 'string' || !name.trim() || name.length > MAX_NAME) throw new ShareError('nome non valido')
    return name.trim()
  })
  if (names.length < MIN_PLAYERS || new Set(names.map(playerKey)).size !== names.length) {
    throw new ShareError('giocatori non validi')
  }

  const createdAt = int(created, 0, 8.64e15)
  const notOpenedPoints = int(notOpened, 1, 1000)
  const player = (seat: unknown) => `p${int(seat, 0, names.length - 1)}`

  const events = list(rawEvents, MAX_EVENTS).map((raw, i): GameEvent => {
    const [seconds, kind, ...rest] = list(raw, MAX_PLAYERS + 2)
    const base = { id: `e${i}`, at: createdAt + int(seconds, 0, 1e9) * 1000 }
    if (kind === 'r') return { ...base, type: 'reentry', player: player(rest[0]), points: int(rest[1], 0, 10_000) }
    if (kind === 'f') return { ...base, type: 'stayOut', player: player(rest[0]) }
    if (rest.length !== names.length) throw new ShareError('mano non valida')
    const scores: Record<string, HandScore> = {}
    for (const [seat, cell] of rest.entries()) {
      if (cell === null) continue
      scores[player(seat)] = cell === 'x'
        ? { points: notOpenedPoints, opened: false }
        : { points: int(cell, 0, 10_000), opened: true }
    }
    return { ...base, type: 'hand', closer: player(kind), scores }
  })

  const match: Match = {
    id, createdAt, events, game: 'scala40',
    players: names.map((name, i) => ({ id: `p${i}`, name })),
    firstDealer: player(dealer),
    rules: { limit: int(limit, 1, 10_000), maxReentries: reentries === null ? null : int(reentries, 0, 1000), notOpenedPoints },
  }
  try {
    currentState(match)
  } catch {
    throw new ShareError('la partita non rispetta le regole')
  }
  return match
}

/** Stessa partita, con le stesse mani: gli id interni non contano. */
export const sameContent = (a: Match, b: Match): boolean => JSON.stringify(pack(a)) === JSON.stringify(pack(b))

// --- Link: le partite compresse stanno tutte dopo il #, che il browser non manda a nessun server.

async function pipe(bytes: Uint8Array<ArrayBuffer>, transform: CompressionStream | DecompressionStream, max = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(transform).getReader()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > max) {
      void reader.cancel()
      throw new ShareError('troppo grande')
    }
    chunks.push(value)
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer())
}

export async function toCode(matches: readonly Match[]): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(matches.map(pack)))
  const bytes = await pipe(json, new CompressionStream('deflate-raw'))
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
    .replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

export async function fromCode(code: string): Promise<Match[]> {
  if (code.length > MAX_LINK) throw new ShareError('troppo grande')
  const matches = await decode(code).catch((error: unknown) => {
    throw error instanceof ShareError ? error : new ShareError('link rovinato')
  })
  if (matches.length === 0) throw new ShareError('nessuna partita')
  return matches
}

async function decode(code: string): Promise<Match[]> {
  const bytes = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
  const json = await pipe(bytes, new DecompressionStream('deflate-raw'), MAX_UNPACKED)
  return list(JSON.parse(new TextDecoder().decode(json)), MAX_MATCHES).map(unpack)
}

export interface Merged { matches: Match[]; added: number; updated: number }

/** Unisce senza perdere niente: le nuove si aggiungono, delle doppie resta quella con più mani segnate. */
export function merge(mine: readonly Match[], incoming: readonly Match[]): Merged {
  const byId = new Map(mine.map((m) => [m.id, m]))
  let added = 0
  let updated = 0
  for (const match of incoming) {
    const have = byId.get(match.id)
    if (!have) added++
    else if (match.events.length > have.events.length) updated++
    else continue
    byId.set(match.id, match)
  }
  return { matches: [...byId.values()].sort((a, b) => b.createdAt - a.createdAt), added, updated }
}
