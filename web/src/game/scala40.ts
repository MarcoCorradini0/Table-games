import type {
  GameEvent, HandEvent, HandScore, Match, PlayerId, Rules, Status,
} from './types'

/** Oltre questo valore in una mano e' di sicuro un errore di battitura. */
export const MAX_HAND_POINTS = 200
export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 6
export const DEFAULT_RULES: Rules = { limit: 101, maxReentries: 1, notOpenedPoints: 100 }

export class RuleError extends Error {}

export interface MatchState {
  totals: Record<PlayerId, number>
  status: Record<PlayerId, Status>
  reentries: Record<PlayerId, number>
  /** In quale mano e' uscito per l'ultima volta (serve per la classifica). */
  exitHand: Record<PlayerId, number>
  handsPlayed: number
  lastDealer: PlayerId | null
  winner: PlayerId | null
}

type Setup = Pick<Match, 'players' | 'firstDealer' | 'rules'>

export function initialState(match: Setup): MatchState {
  const each = <T>(value: T) => Object.fromEntries(match.players.map((p) => [p.id, value]))
  return {
    totals: each(0),
    status: each<Status>('in'),
    reentries: each(0),
    exitHand: {},
    handsPlayed: 0,
    lastDealer: null,
    winner: null,
  }
}

const withStatus = (match: Setup, state: MatchState, status: Status): PlayerId[] =>
  match.players.filter((p) => state.status[p.id] === status).map((p) => p.id)

export const activePlayers = (match: Setup, state: MatchState) => withStatus(match, state, 'in')
/** Usciti che devono ancora dire se rientrano: finche' ce ne sono non si segna un'altra mano. */
export const pendingPlayers = (match: Setup, state: MatchState) => withStatus(match, state, 'deciding')

function nextActive(match: Setup, state: MatchState, from: PlayerId): PlayerId {
  const seat = match.players.findIndex((p) => p.id === from)
  for (let step = 1; step <= match.players.length; step++) {
    const player = match.players[(seat + step) % match.players.length]!
    if (state.status[player.id] === 'in') return player.id
  }
  return from
}

/** Chi da' le carte e chi inizia nella prossima mano. Chi e' fuori viene saltato. */
export function turn(match: Setup, state: MatchState): { dealer: PlayerId; starter: PlayerId } {
  const dealer = state.lastDealer === null
    ? match.firstDealer
    : nextActive(match, state, state.lastDealer)
  return { dealer, starter: nextActive(match, state, dealer) }
}

export function checkHandScore(score: HandScore, rules: Rules): string | null {
  if (!Number.isInteger(score.points) || score.points < 1) return 'Servono almeno 1 punto'
  if (score.points > MAX_HAND_POINTS) return `Massimo ${MAX_HAND_POINTS} punti a mano`
  if (!score.opened && score.points !== rules.notOpenedPoints) {
    return `Chi non apre paga ${rules.notOpenedPoints}`
  }
  return null
}

export function checkReentryPoints(points: number, rules: Rules): string | null {
  if (!Number.isInteger(points) || points < 0) return 'Scrivi un punteggio'
  if (points >= rules.limit) return `Deve essere meno di ${rules.limit}`
  return null
}

/** Applica un evento. Se non rispetta le regole lancia RuleError e lo stato resta com'era. */
export function apply(match: Setup, state: MatchState, event: GameEvent): MatchState {
  if (state.winner !== null) throw new RuleError('La partita è finita')
  switch (event.type) {
    case 'hand': return applyHand(match, state, event)
    case 'reentry': {
      if (state.status[event.player] !== 'deciding') throw new RuleError('Non può rientrare')
      const problem = checkReentryPoints(event.points, match.rules)
      if (problem) throw new RuleError(problem)
      return {
        ...state,
        totals: { ...state.totals, [event.player]: event.points },
        status: { ...state.status, [event.player]: 'in' },
        reentries: { ...state.reentries, [event.player]: state.reentries[event.player]! + 1 },
      }
    }
    case 'stayOut': {
      if (state.status[event.player] !== 'deciding') throw new RuleError('Non deve decidere')
      return { ...state, status: { ...state.status, [event.player]: 'out' } }
    }
  }
}

function applyHand(match: Setup, state: MatchState, hand: HandEvent): MatchState {
  const { rules } = match
  if (pendingPlayers(match, state).length > 0) throw new RuleError('Prima va deciso chi rientra')

  const active = activePlayers(match, state)
  if (!active.includes(hand.closer)) throw new RuleError('Chi ha chiuso non è in gioco')
  const losers = active.filter((id) => id !== hand.closer)
  if (Object.keys(hand.scores).length !== losers.length) {
    throw new RuleError('I punti non corrispondono a chi è in gioco')
  }

  const next: MatchState = {
    ...state,
    totals: { ...state.totals },
    status: { ...state.status },
    exitHand: { ...state.exitHand },
    lastDealer: turn(match, state).dealer,
    handsPlayed: state.handsPlayed + 1,
  }

  for (const id of losers) {
    const score = hand.scores[id]
    if (!score) throw new RuleError('I punti non corrispondono a chi è in gioco')
    const problem = checkHandScore(score, rules)
    if (problem) throw new RuleError(problem)

    const total = state.totals[id]! + score.points
    next.totals[id] = total
    if (total >= rules.limit) {
      const canReturn = rules.maxReentries === null || state.reentries[id]! < rules.maxReentries
      next.status[id] = canReturn ? 'deciding' : 'out'
      next.exitHand[id] = next.handsPlayed
    }
  }

  // Rimasto uno solo sotto il limite: ha vinto, e gli altri non possono piu' rientrare.
  const survivors = activePlayers(match, next)
  if (survivors.length === 1) {
    next.winner = survivors[0]!
    for (const id of pendingPlayers(match, next)) next.status[id] = 'out'
  }
  return next
}

/** Lo stato dopo ogni evento, nello stesso ordine di match.events. */
export function timeline(match: Match): MatchState[] {
  const states: MatchState[] = []
  let state = initialState(match)
  for (const event of match.events) {
    state = apply(match, state, event)
    states.push(state)
  }
  return states
}

export const currentState = (match: Match): MatchState =>
  timeline(match).at(-1) ?? initialState(match)

/** Aggiunge un evento, controllandolo prima. */
export function record(match: Match, event: GameEvent): Match {
  apply(match, currentState(match), event)
  return { ...match, events: [...match.events, event] }
}

export const undoLast = (match: Match): Match => ({ ...match, events: match.events.slice(0, -1) })

export interface Correction {
  match: Match
  /** Mani successive che non tornano piu' (e' cambiato chi era in gioco) e vanno risegnate. */
  lostHands: number
}

/**
 * Corregge una mano gia' segnata e rigioca tutto quello che viene dopo.
 * Rientri e rinunce che non servono piu' vengono tolti; alla prima mano che non torna ci si ferma.
 */
export function correctHand(match: Match, corrected: HandEvent): Correction {
  const index = match.events.findIndex((e) => e.id === corrected.id && e.type === 'hand')
  if (index < 0) throw new RuleError('Mano non trovata')

  const events = match.events.slice(0, index)
  let state = events.reduce((s, e) => apply(match, s, e), initialState(match))
  state = apply(match, state, corrected)
  events.push(corrected)

  const later = match.events.slice(index + 1)
  let lostHands = 0
  for (const [i, event] of later.entries()) {
    try {
      state = apply(match, state, event)
      events.push(event)
    } catch (error) {
      if (!(error instanceof RuleError)) throw error
      if (event.type !== 'hand') continue
      lostHands = later.slice(i).filter((e) => e.type === 'hand').length
      break
    }
  }
  return { match: { ...match, events }, lostHands }
}

/** Chi e' in vantaggio: ha meno punti tra chi e' in gioco. Piu' di uno se sono pari, nessuno prima di iniziare. */
export function leaders(match: Setup, state: MatchState): PlayerId[] {
  if (state.handsPlayed === 0) return []
  const active = activePlayers(match, state)
  const best = Math.min(...active.map((id) => state.totals[id]!))
  return active.filter((id) => state.totals[id] === best)
}

/** Negativo se a arriva davanti a b: conta chi e' uscito piu' tardi, poi chi ha meno punti. 0 = pari. */
export function compareRank(state: MatchState, a: PlayerId, b: PlayerId): number {
  const exit = (id: PlayerId) => (state.status[id] === 'in' ? Infinity : state.exitHand[id] ?? 0)
  const [ea, eb] = [exit(a), exit(b)]
  return ea !== eb ? (eb > ea ? 1 : -1) : state.totals[a]! - state.totals[b]!
}

/** Dal vincitore in giu'. */
export const standings = (match: Match, state: MatchState): PlayerId[] =>
  match.players.map((p) => p.id).sort((a, b) => compareRank(state, a, b))
