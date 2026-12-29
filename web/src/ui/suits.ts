/** Ogni posto al tavolo ha un seme: quattro classici, poi il jolly e i denari.
 * La corona no: e' il segno di chi e' in vantaggio. */
export interface Suit {
  name: string
  color: string
  path: string
}

export const SUITS: readonly Suit[] = [
  {
    name: 'picche', color: '#16261f',
    path: 'M12 1.5C9 6 3 9.5 3 14.2 3 17 5 19 7.5 19c1.5 0 2.7-.7 3.5-1.7-.2 2-1 3.7-2.5 5.2h7c-1.5-1.5-2.3-3.2-2.5-5.2.8 1 2 1.7 3.5 1.7 2.5 0 4.5-2 4.5-4.8C21 9.5 15 6 12 1.5z',
  },
  {
    name: 'cuori', color: '#bd1f30',
    path: 'M12 21.5C5 16 2 12.3 2 8.3 2 5.2 4.3 3 7 3c2 0 3.9 1.1 5 3 1.1-1.9 3-3 5-3 2.7 0 5 2.2 5 5.3 0 4-3 7.7-10 13.2z',
  },
  {
    name: 'fiori', color: '#16261f',
    path: 'M12 1.8a4.9 4.9 0 0 1 3.3 8.5 4.9 4.9 0 1 1-2.1 7c.3 2 1 3.7 2.3 5.2h-7c1.3-1.5 2-3.2 2.3-5.2a4.9 4.9 0 1 1-2.1-7A4.9 4.9 0 0 1 12 1.8z',
  },
  {
    name: 'quadri', color: '#bd1f30',
    path: 'M12 1.5c2.2 4 5 7.5 8 10.5-3 3-5.8 6.5-8 10.5C9.8 18.5 7 15 4 12c3-3 5.8-6.5 8-10.5z',
  },
  {
    name: 'jolly', color: '#1b6b4c',
    path: 'M12 1.5l3.1 7 7.6.8-5.7 5.1 1.6 7.5L12 18.1l-6.6 3.8L7 14.4 1.3 9.3l7.6-.8z',
  },
  {
    name: 'denari', color: '#94690f',
    path: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  },
]

export const suitOf = (seat: number): Suit => SUITS[seat % SUITS.length]!
