export type PlayerId = string

export interface Player {
  id: PlayerId
  name: string
}

export interface Rules {
  /** Chi arriva a questo punteggio (o lo supera) esce. */
  limit: number
  /** Quante volte puo' rientrare ogni giocatore. null = senza limite. */
  maxReentries: number | null
  /** Quanto paga chi non ha aperto. */
  notOpenedPoints: number
}

export interface HandScore {
  points: number
  /** false = non ha "aperto": paga il valore fisso notOpenedPoints. */
  opened: boolean
}

export interface HandEvent {
  type: 'hand'
  id: string
  at: number
  /** Chi ha chiuso: fa 0 e non compare in scores. */
  closer: PlayerId
  scores: Record<PlayerId, HandScore>
}

/** Un giocatore uscito rientra con i punti decisi al tavolo. */
export interface ReentryEvent {
  type: 'reentry'
  id: string
  at: number
  player: PlayerId
  points: number
}

/** Un giocatore uscito poteva rientrare ma ha scelto di no. */
export interface StayOutEvent {
  type: 'stayOut'
  id: string
  at: number
  player: PlayerId
}

export type GameEvent = HandEvent | ReentryEvent | StayOutEvent

/**
 * Una partita e' l'elenco di cio' che e' successo al tavolo.
 * Totali, uscite, turni e vincitore non si salvano mai: si ricalcolano sempre da qui,
 * cosi' non possono andare fuori sincrono con le mani segnate.
 */
export interface Match {
  id: string
  game: 'scala40'
  createdAt: number
  /** In ordine di posto al tavolo, in senso orario. */
  players: Player[]
  firstDealer: PlayerId
  rules: Rules
  events: GameEvent[]
}

/** in = sta giocando, deciding = uscito ma puo' rientrare, out = fuori. */
export type Status = 'in' | 'deciding' | 'out'
