<script lang="ts">
  import { currentState } from '../game/scala40'
  import { LONG_LINK, toCode } from '../game/share'
  import type { Match } from '../game/types'
  import { plural } from './format'

  /** Apre il menu di condivisione del telefono (WhatsApp e le altre app) con una o piu' partite in un link. */
  interface Props { matches: readonly Match[]; label: string; primary?: boolean }
  let { matches, label, primary = false }: Props = $props()

  let link = $state('')
  let message = $state('')

  // Il link si prepara prima: il telefono apre il menu di condivisione solo subito dopo il tocco.
  $effect(() => {
    let current = true
    link = ''
    message = ''
    toCode(matches).then(
      (code) => { if (current) link = `${location.origin}${location.pathname}#/ricevi/${code}` },
      () => { if (current) message = 'Questo telefono non riesce a preparare il link: va aggiornato.' },
    )
    return () => { current = false }
  })

  const text = $derived.by(() => {
    const [match, ...others] = matches
    if (!match) return ''
    if (others.length) return `Scala 40: ${matches.length} partite. Apri il link per averle nelle tue statistiche.`
    const end = currentState(match)
    const winner = match.players.find((p) => p.id === end.winner)?.name
    return `Scala 40: ${winner ? `vince ${winner} in ` : ''}${plural(end.handsPlayed, 'mano', 'mani')}. Apri il link per averla nelle tue statistiche.`
  })

  async function share() {
    message = ''
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Scaletta', text, url: link })
        if (link.length > LONG_LINK) message = 'Il link è lunghissimo: se WhatsApp lo taglia, mandalo per email.'
        return
      }
    } catch (error) {
      // Menu chiuso senza scegliere: va bene cosi'. Se invece non si e' aperto, si copia il link.
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${link}`)
      message = 'Qui il menu di condivisione non si apre: ho copiato il link, incollalo in una chat.'
    } catch {
      message = 'Condivisione non riuscita. Riprova.'
    }
  }
</script>

<button class={primary ? 'principale' : 'secondario'} disabled={!link} onclick={share}>
  <span>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.2 10.7l7.6-4.4M8.2 13.3l7.6 4.4" /><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /></svg>
    {label}
  </span>
</button>
{#if message}<p role="status">{message}</p>{/if}

<style>
  span { display: inline-flex; align-items: center; justify-content: center; gap: 0.6rem; }
  svg { width: 1.35rem; height: 1.35rem; flex: none; fill: currentColor; stroke: currentColor; stroke-width: 2; }
  p { margin-top: 0.4rem; text-align: center; font-size: 1rem; }
</style>
