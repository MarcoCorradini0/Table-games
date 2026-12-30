<script lang="ts">
  import { currentState } from '../game/scala40'
  import { LONG_LINK, toCode } from '../game/share'
  import type { Match } from '../game/types'
  import { plural } from './format'
  import Icon from './Icon.svelte'

  /** Apre il menu di condivisione del telefono (WhatsApp e le altre app) con una o più partite in un link. */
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
      // Menu chiuso senza scegliere: va bene così. Se invece non si è aperto, si copia il link.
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
    <Icon name="share" />
    {label}
  </span>
</button>
{#if message}<p role="status">{message}</p>{/if}

<style>
  /* Al centro ci sta la scritta, come negli altri pulsanti: l'icona le sporge a sinistra. */
  span { position: relative; display: block; width: fit-content; margin-inline: auto; }
  span :global(svg) { position: absolute; right: calc(100% + 0.45rem); top: 50%; translate: 0 -50%; }
  p { margin-top: 0.4rem; text-align: center; font-size: 1rem; }
</style>
