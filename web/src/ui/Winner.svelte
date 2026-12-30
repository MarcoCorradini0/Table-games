<script lang="ts">
  import { onMount } from 'svelte'
  import { backOut } from 'svelte/easing'
  import { prefersReducedMotion } from 'svelte/motion'
  import { fade, fly } from 'svelte/transition'
  import { standings, type MatchState } from '../game/scala40'
  import type { Match } from '../game/types'
  import Card from './Card.svelte'
  import Crown from './Crown.svelte'
  import Icon from './Icon.svelte'
  import Pip from './Pip.svelte'
  import ShareLink from './ShareLink.svelte'
  import { confetti } from './confetti'
  import { modal } from './modal'
  import { suitOf } from './suits'

  interface Props { match: Match; state: MatchState; onrematch: () => void; onhome: () => void; onclose: () => void }
  let { match, state: end, onrematch, onhome, onclose }: Props = $props()

  // La carta di chi vince arriva coperta e si gira: è il momento della festa.
  let revealed = $state(false)
  onMount(() => {
    const timer = setTimeout(() => { revealed = true }, 550)
    return () => clearTimeout(timer)
  })

  const ranking = $derived(standings(match, end))
  const winner = $derived(ranking[0]!)
  const others = $derived(ranking.slice(1))
  const seat = (id: string) => match.players.findIndex((p) => p.id === id)
  const nameOf = (id: string) => match.players[seat(id)]!.name
</script>

<dialog
  aria-label="Fine partita"
  {@attach modal}
  transition:fade={{ duration: 200 }}
  oncancel={(e) => { e.preventDefault(); onclose() }}
  {onclose}
>
  <canvas {@attach confetti} aria-hidden="true"></canvas>
  <div class="contenuto">
    <div class="ventaglio" aria-hidden="true">
      {#each others as id, i (id)}
        <div class="posto" style:--i={i - (others.length - 1) / 2} style:--passo="{Math.min(26, 90 / others.length)}deg">
          <Card faceDown />
        </div>
      {/each}
      <div class="vincente">
        {#if revealed}<span class="corona" in:fly={{ y: -90, delay: 500, duration: prefersReducedMotion.current ? 0 : 600, easing: backOut }}><Crown /></span>{/if}
        <Card faceDown={!revealed}>
          <span class="angolo"><Pip suit={suitOf(seat(winner))} /></span>
          <span class="seme"><Pip suit={suitOf(seat(winner))} /></span>
          <span class="angolo giu"><Pip suit={suitOf(seat(winner))} /></span>
        </Card>
      </div>
    </div>

    <h1>Vince {nameOf(winner)}</h1>
    <p>
      {end.handsPlayed === 1 ? 'In una mano sola' : `In ${end.handsPlayed} mani`},
      con {end.totals[winner]} {end.totals[winner] === 1 ? 'punto' : 'punti'}
    </p>

    <ol class="vetro">
      {#each ranking as id, i (id)}
        <li>
          <span class="arrivo">{i + 1}</span>
          <span class="nome">{nameOf(id)}</span>
          {#if end.reentries[id]}
            <span class="rientri">{end.reentries[id] === 1 ? '1 rientro' : `${end.reentries[id]} rientri`}</span>
          {/if}
          <span class="punti">{end.totals[id]}</span>
        </li>
      {/each}
    </ol>

    <button class="principale" onclick={onrematch}>Rivincita</button>
    <div class="invia"><ShareLink matches={[match]} label="Condividi la partita" /></div>
    <div class="altro">
      <button class="discreto" onclick={onclose}>Guarda il foglio</button>
      <button class="discreto" onclick={onhome}><Icon name="home" />Torna all'inizio</button>
    </div>
  </div>
</dialog>

<style>
  dialog {
    width: 100%;
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    outline: none;
    background: radial-gradient(90% 55% at 50% 26%, rgb(63 178 136 / 0.45), transparent), rgb(5 36 25 / 0.74);
    -webkit-backdrop-filter: blur(26px) saturate(1.6);
    backdrop-filter: blur(26px) saturate(1.6);
    color: var(--su-panno);
    text-align: center;
  }
  canvas { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .contenuto {
    position: relative;
    display: flex;
    flex-direction: column;
    max-width: 34rem;
    min-height: 100%;
    margin-inline: auto;
    padding: calc(1.5rem + env(safe-area-inset-top)) var(--bordo) calc(1.25rem + env(safe-area-inset-bottom));
  }

  .ventaglio { position: relative; height: 15.5rem; margin-block: auto 0.5rem; }
  .posto, .vincente { position: absolute; left: 50%; }
  .posto {
    top: 2.75rem;
    width: 6.5rem;
    margin-left: -3.25rem;
    transform-origin: 50% 120%;
    transform: rotate(calc(var(--i) * var(--passo)));
    animation: ventaglio 0.8s var(--gira) backwards;
  }
  .vincente { top: 1.5rem; width: 9rem; margin-left: -4.5rem; animation: arriva 0.6s var(--gira) backwards; }
  @keyframes ventaglio { from { transform: rotate(0deg); } }
  @keyframes arriva { from { transform: translateY(5rem) scale(0.6); opacity: 0; } }

  .corona { position: absolute; left: 50%; top: -2.1rem; z-index: 1; margin-left: -1.95rem; font-size: 3rem; }

  .angolo { position: absolute; top: 7cqw; left: 7cqw; font-size: 17cqw; }
  .giu { inset: auto 7cqw 7cqw auto; rotate: 180deg; }
  .seme { position: absolute; inset: 0; display: grid; place-items: center; font-size: 58cqw; }

  h1 { font-size: clamp(2.5rem, 13vw, 4rem); letter-spacing: -0.02em; overflow-wrap: anywhere; }
  p { margin-top: 0.25rem; color: var(--su-panno-tenue); font-size: 1.25rem; }

  ol { margin: 1.25rem 0 auto; padding: 0.3rem 1rem; text-align: left; font-size: 1.2rem; }
  li { display: flex; align-items: baseline; gap: 0.75rem; padding: 0.4rem 0; }
  li + li { border-top: 1px solid var(--riga); }
  .arrivo { width: 1.2rem; font: 650 1.2rem var(--indice); color: var(--ottone); }
  .nome { flex: 1; font-weight: 500; }
  .rientri { color: var(--su-panno-tenue); font-size: 1rem; }
  .punti { min-width: 2.5rem; text-align: right; font: 650 1.4rem var(--indice); }

  .principale { margin-top: 1.25rem; }
  .invia { margin-top: 0.7rem; }
  .altro { display: flex; justify-content: space-between; gap: 0.5rem; margin-top: 0.8rem; }
</style>
