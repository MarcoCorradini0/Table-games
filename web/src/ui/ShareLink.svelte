<script lang="ts">
  import { currentState } from '../game/scala40'
  import { LONG_LINK, toCode } from '../game/share'
  import type { Match } from '../game/types'
  import { plural } from './format'

  /** Il pulsante che manda una o piu' partite con un link. */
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

  async function send() {
    message = ''
    try {
      if (navigator.share) {
        await navigator.share({ text, url: link })
      } else {
        await navigator.clipboard.writeText(`${text}\n${link}`)
        message = 'Link copiato: incollalo in una chat.'
      }
      if (link.length > LONG_LINK) message = 'Il link è lunghissimo: se WhatsApp lo taglia, mandalo per email.'
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) message = 'Invio non riuscito. Riprova.'
    }
  }
</script>

<button class={primary ? 'principale' : 'secondario'} disabled={!link} onclick={send}>{label}</button>
{#if message}<p role="status">{message}</p>{/if}

<style>
  p { margin-top: 0.4rem; text-align: center; font-size: 1rem; }
</style>
