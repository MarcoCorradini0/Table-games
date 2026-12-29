import { merge, type Merged } from './game/share'
import type { Match } from './game/types'
import { load, onExternalChange, save, type Saved } from './storage'

/** randomUUID esiste solo su https: getRandomValues c'e' sempre. */
export const newId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')

/** Chrome su Android lo manda quando l'app si puo' installare. Non e' ancora nei tipi del browser. */
interface InstallPromptEvent extends Event { prompt(): Promise<unknown> }

class AppStore {
  saved = $state.raw<Saved>(load())
  route = $state(location.hash.slice(1) || '/')
  saveFailed = $state(false)
  /** Presente quando c'e' una versione nuova gia' scaricata, pronta da attivare. */
  applyUpdate = $state<(() => void) | null>(null)
  /** Presente quando il telefono permette di installare l'app. */
  installPrompt = $state.raw<InstallPromptEvent | null>(null)

  constructor() {
    addEventListener('hashchange', () => { this.route = location.hash.slice(1) || '/' })
    onExternalChange((data) => { this.saved = data })
    addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault()
      this.installPrompt = e as InstallPromptEvent
    })
    addEventListener('appinstalled', () => { this.installPrompt = null })
  }

  /** L'invito vale una volta sola: se si rifiuta, sara' il browser a riproporlo. */
  install(): void {
    void this.installPrompt?.prompt()
    this.installPrompt = null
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

  /** Una partita arrivata con un link: prende il posto di quella che c'era, se c'era. */
  receive(match: Match): void {
    this.#take(merge(this.saved.matches.filter((m) => m.id !== match.id), [match]), [match])
  }

  /** Tante partite insieme: si aggiungono a quelle che ci sono, senza cancellare niente. */
  receiveAll(matches: Match[]): void {
    this.#take(merge(this.saved.matches, matches), matches)
  }

  #take({ matches }: Merged, from: Match[]): void {
    const names = new Set([...this.saved.names, ...from.flatMap((m) => m.players.map((p) => p.name))])
    this.#update({ matches, names: [...names].slice(0, 30) })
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
