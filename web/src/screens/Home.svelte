<script lang="ts">
  import { app, go } from '../store.svelte'
  import { currentState } from '../game/scala40'
  import type { Match } from '../game/types'
  import Card from '../ui/Card.svelte'
  import Pip from '../ui/Pip.svelte'
  import { inIPhoneBrowser } from '../ui/device'
  import { plural } from '../ui/format'
  import { SUITS, suitOf } from '../ui/suits'

  const cuori = SUITS[1]!
  const date = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })

  const games = $derived(app.saved.matches.map((match) => ({ match, state: currentState(match) })))
  const open = $derived(games.filter((g) => g.state.winner === null))
  const finished = $derived(games.filter((g) => g.state.winner !== null))

  const nameOf = (match: Match, id: string | null) => match.players.find((p) => p.id === id)?.name ?? ''
  const seatOf = (match: Match, id: string | null) => match.players.findIndex((p) => p.id === id)
  const hands = (count: number) => plural(count, 'mano', 'mani')
</script>

<main>
  <!-- 10, fante, donna e re valgono 40: la scala che apre il gioco. -->
  <div class="scala" aria-hidden="true">
    {#each ['10', 'J', 'Q', 'K'] as value, i (value)}
      <div class="posto" style:--i={i - 1.5}>
        <Card>
          <span class="indice">{value}<Pip suit={cuori} /></span>
          <span class="grande"><Pip suit={cuori} /></span>
        </Card>
      </div>
    {/each}
  </div>

  <h1>Scaletta</h1>
  <p class="sotto">Voi giocate a Scala 40, qui restano i punti.</p>

  <nav>
    {#each open as { match, state } (match.id)}
      <button class="principale riprendi" onclick={() => go(`/partita/${match.id}`)}>
        Continua la partita
        <small>{match.players.map((p) => p.name).join(', ')}: {hands(state.handsPlayed)}</small>
      </button>
    {/each}
    <button class={open.length ? 'secondario' : 'principale'} onclick={() => go('/nuova')}>Nuova partita</button>
    {#if finished.length}
      <button class="secondario" onclick={() => go('/statistiche')}>Statistiche</button>
    {/if}
  </nav>

  {#if finished.length}
    <section>
      <h2>Partite giocate</h2>
      <ul>
        {#each finished as { match, state } (match.id)}
          <li>
            <button onclick={() => go(`/partita/${match.id}`)}>
              <span class="seme"><Pip suit={suitOf(seatOf(match, state.winner))} /></span>
              <span class="testo">
                <strong>Vince {nameOf(match, state.winner)}</strong>
                <span>{date.format(match.createdAt)}, {hands(state.handsPlayed)}</span>
              </span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <div class="fondo">
    <button class="discreto" onclick={() => go('/scambio')}>Condividi e ricevi</button>
    {#if app.installPrompt}
      <button class="discreto" onclick={() => app.install()}>Installa l'app</button>
    {:else if inIPhoneBrowser}
      <p>Per averla come app: tocca Condividi, poi Aggiungi alla schermata Home.</p>
    {/if}
  </div>
</main>

<style>
  main {
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: calc(2.5rem + env(safe-area-inset-top)) var(--bordo) calc(2rem + env(safe-area-inset-bottom));
    text-align: center;
  }

  .scala { position: relative; height: 13.5rem; margin-bottom: 1.5rem; }
  .posto {
    position: absolute;
    left: 50%;
    top: 1.25rem;
    width: 7.5rem;
    margin-left: -3.75rem;
    transform-origin: 50% 150%;
    transform: rotate(calc(var(--i) * 13deg));
    animation: apri 0.9s var(--gira) backwards 0.15s;
  }
  @keyframes apri { from { transform: rotate(0deg) translateY(1.5rem); } }
  .indice {
    position: absolute;
    top: 6cqw;
    left: 7cqw;
    display: grid;
    justify-items: center;
    gap: 1cqw;
    font: 650 25cqw/0.9 var(--indice);
    letter-spacing: -0.04em;
    color: var(--rosso);
  }
  .indice :global(svg) { font-size: 17cqw; }
  .grande { position: absolute; right: 9cqw; bottom: 9cqw; font-size: 46cqw; }

  h1 { font-size: 3.5rem; letter-spacing: -0.02em; }
  .sotto { margin-top: 0.35rem; color: var(--su-panno-tenue); font-size: 1.25rem; }

  nav { display: grid; gap: 0.9rem; margin-top: 2rem; }
  small { display: block; margin-top: 0.15rem; font: 500 1rem/1.3 var(--testo); overflow-wrap: anywhere; }
  .riprendi { padding-block: 0.75rem; }

  .fondo { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.25rem 1.5rem; margin-top: auto; padding-top: 2.5rem; color: var(--su-panno-tenue); }

  section { margin-top: 2.75rem; text-align: left; }
  h2 { font-size: 1.4rem; margin-bottom: 0.5rem; }
  li + li { border-top: 1px solid rgb(246 240 220 / 0.18); }
  li button { display: flex; align-items: center; gap: 0.85rem; width: 100%; min-height: 4rem; text-align: left; }
  .seme {
    display: grid;
    place-items: center;
    width: 2.1rem;
    height: 2.75rem;
    border-radius: 0.3rem;
    background: var(--carta);
    font-size: 1.25rem;
  }
  .testo { display: grid; }
  .testo span { color: var(--su-panno-tenue); font-size: 1rem; }
</style>
