import { rank, RANKS, suitIndex, type CardId } from '../game/cards'
import { SUITS } from './suits'

/**
 * Fante, donna e re del mazzo francese classico. Ogni file è mezza carta: l'altra metà è la stessa
 * capovolta. Disegni di Dmitry Fomin, di pubblico dominio (CC0), presi da Wikimedia Commons.
 */
const files = import.meta.glob<string>('./figure/*.webp', { eager: true, query: '?url', import: 'default' })

/** Il disegno della carta, se è una figura. */
export const courtOf = (card: CardId): string | undefined =>
  files[`./figure/${SUITS[suitIndex(card)]!.name}-${RANKS[rank(card)]}.webp`]
