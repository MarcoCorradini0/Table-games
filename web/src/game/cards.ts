/**
 * Il mazzo da 52. Una carta e' un numero: 0-12 picche, 13-25 cuori, 26-38 fiori, 39-51 quadri
 * (lo stesso ordine di ui/suits.ts). Dentro il seme l'asso vale 0 e il re 12.
 */
export type CardId = number

export const DECK: readonly CardId[] = Array.from({ length: 52 }, (_, i) => i)
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const
const SPOKEN = ['Asso', 'Due', 'Tre', 'Quattro', 'Cinque', 'Sei', 'Sette', 'Otto', 'Nove', 'Dieci', 'Fante', 'Donna', 'Re']
const SUIT_NAMES = ['picche', 'cuori', 'fiori', 'quadri']

export const suitIndex = (card: CardId): number => Math.floor(card / 13)
export const rank = (card: CardId): number => card % 13
export const isRed = (card: CardId): boolean => suitIndex(card) % 2 === 1
export const cardName = (card: CardId): string => `${SPOKEN[rank(card)]} di ${SUIT_NAMES[suitIndex(card)]}`

/** Numero a caso da 0 a max escluso, tutti con la stessa probabilita'. */
function randomBelow(max: number): number {
  const limit = 2 ** 32 - (2 ** 32 % max)
  const box = new Uint32Array(1)
  do crypto.getRandomValues(box); while (box[0]! >= limit)
  return box[0]! % max
}

export function shuffled(): CardId[] {
  const cards = [...DECK]
  for (let i = cards.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1)
    ;[cards[i], cards[j]] = [cards[j]!, cards[i]!]
  }
  return cards
}
