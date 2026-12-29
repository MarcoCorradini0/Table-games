import type { Match } from './game/types'
import { load, onExternalChange, save, type Saved } from './storage'

/** randomUUID esiste solo su https: getRandomValues c'e' sempre. */
export const newId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')

class AppStore {
  saved = $state.raw<Saved>(load())
  route = $state(location.hash.slice(1) || '/')
  saveFailed = $state(false)
  /** Presente quando c'e' una versione nuova gia' scaricata, pronta da attivare. */
  applyUpdate = $state<(() => void) | null>(null)

  constructor() {
    addEventListener('hashchange', () => { this.route = location.hash.slice(1) || '/' })
    onExternalChange((data) => { this.saved = data })
  }

  match(id: string): Match | undefined {
    return this.saved.matches.find((m) => m.id === id)
  }

  addMatch(match: Match): void {
    const names = match.players.map((p) => p.name)
    this.#update({
      matches: [match, ...this.saved.matches],
      names: [...names, ...this.saved.names.filter((n) => !names.includes(n))].slice(0, 30),
      limit: match.rules.limit,
      maxReentries: match.rules.maxReentries,
    })
    // Chiede al browser di non cancellare i dati quando il telefono ha poco spazio.
    void navigator.storage?.persist?.()
  }

  replaceMatch(match: Match): void {
    this.#update({ matches: this.saved.matches.map((m) => (m.id === match.id ? match : m)) })
  }

  deleteMatch(id: string): void {
    this.#update({ matches: this.saved.matches.filter((m) => m.id !== id) })
  }

  #update(change: Partial<Saved>): void {
    this.saved = { ...this.saved, ...change }
    this.saveFailed = !save(this.saved)
  }
}

export const app = new AppStore()

export function go(path: string, replace = false): void {
  if (replace) location.replace(`#${path}`)
  else location.hash = path
}
