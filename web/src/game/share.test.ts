import { describe, expect, it } from 'vitest'
import { currentState } from './scala40'
import { ShareError, fromCode, merge, pack, sameContent, toCode, unpack } from './share'
import { computeStats } from './stats'
import { back, hand, newMatch, play, stay } from './testing'
import type { Match } from './types'

const names = ['Nicolò', 'Maria Antonietta', 'Sara']
const full = (): Match => ({
  ...play(newMatch(names, { limit: 101, maxReentries: null }),
    hand('Nicolò', { 'Maria Antonietta': 'no', Sara: 10 }), hand('Sara', { ['Nicolò']: 7, 'Maria Antonietta': 20 }),
    back('Maria Antonietta', 10), hand('Nicolò', { 'Maria Antonietta': 95, Sara: 12 }), stay('Maria Antonietta'),
    hand('Nicolò', { Sara: 'no' })),
  id: 'abc123', createdAt: Date.UTC(2026, 11, 29, 21),
})
/** La partita impacchettata con un pezzo cambiato. */
const broken = (index: number, value: unknown) => pack(full()).with(index, value)

describe('partita in un link', () => {
  it('arriva uguale: nomi, mani, rientri, vincitore e statistiche', async () => {
    const code = await toCode([full()])
    expect(code).toMatch(/^[\w-]+$/)
    const [got] = (await fromCode(code)) as [Match]
    expect(sameContent(got, full())).toBe(true)
    const end = currentState(got)
    expect(got.players.find((p) => p.id === end.winner)!.name).toBe('Nicolò')
    expect(computeStats([got])).toEqual(computeStats([full()]))
  })

  it('una partita da 60 mani in 6 sta in un messaggio', async () => {
    const six = ['A', 'B', 'C', 'D', 'E', 'F']
    let long = newMatch(six, { limit: 9000 })
    for (let i = 0; i < 60; i++) {
      long = play(long, hand(six[i % 6]!, Object.fromEntries(six.filter((_, j) => j !== i % 6).map((n, j) => [n, 1 + (i * 37 + j * 11) % 99]))))
    }
    expect((await toCode([long])).length).toBeLessThan(2000)
  })

  it.each(['', 'ciao', '%%%', 'A'.repeat(500_001)])('rifiuta un link rovinato (%#)', async (code) => {
    await expect(fromCode(code)).rejects.toThrow(ShareError)
  })

  it('un link tagliato a metà viene rifiutato', async () => {
    const code = await toCode([full()])
    await expect(fromCode(code.slice(0, code.length / 2))).rejects.toThrow(ShareError)
  })
})

describe('dati che arrivano da fuori', () => {
  it.each([
    ['non è un elenco', { id: 'x' }],
    ['formato futuro', broken(0, 2)],
    ['id che non è un id', broken(1, '../x')],
    ['id speciale', broken(1, '__proto__')],
    ['data impossibile', broken(2, -1)],
    ['chi dà le carte non esiste', broken(6, 9)],
    ['un giocatore solo', broken(7, ['A'])],
    ['due volte la stessa persona', broken(7, ['Sara', 'sara', 'Anna'])],
    ['nome troppo lungo', broken(7, ['x'.repeat(17), 'B', 'C'])],
    ['mano con un posto in meno', broken(8, [[0, 0, null, 5]])],
    ['punti non numerici', broken(8, [[0, 0, null, '5', 5]])],
    ['mano contro le regole', broken(8, [[0, 0, null, 0, 5]])],
    ['troppi eventi', broken(8, Array(1001).fill([0, 0, null, 5, 5]))],
  ])('rifiuta: %s', (_, data) => {
    expect(() => unpack(data)).toThrow(ShareError)
  })
})

describe('tutte le partite in un link', () => {
  it('arrivano tutte uguali', async () => {
    const all = Array.from({ length: 300 }, (_, i) => ({ ...full(), id: `m${i}`, createdAt: full().createdAt + i }))
    const got = await fromCode(await toCode(all))
    expect(got).toHaveLength(300)
    expect(got.every((m, i) => sameContent(m, all[i]!))).toBe(true)
  })

  it('basta una partita rovinata per rifiutare il link: meglio niente che metà', async () => {
    const bad = { ...full(), players: full().players.map((p) => ({ ...p, name: 'x'.repeat(17) })) }
    await expect(toCode([full(), bad]).then(fromCode)).rejects.toThrow(ShareError)
  })

  it('un link vuoto non è un link', async () => {
    await expect(toCode([]).then(fromCode)).rejects.toThrow(ShareError)
  })

  it('unendo non si perde niente: nuove aggiunte, doppie tenute nella versione più completa', () => {
    const longer = full()
    const shorter = { ...full(), events: full().events.slice(0, 2) }
    const other = { ...full(), id: 'nuova', createdAt: full().createdAt + 1 }
    expect(merge([longer], [shorter, other])).toEqual({ matches: [other, longer], added: 1, updated: 0 })
    expect(merge([shorter], [longer])).toEqual({ matches: [longer], added: 0, updated: 1 })
    expect(merge([longer], [longer])).toMatchObject({ added: 0, updated: 0 })
  })
})
