<script lang="ts">
  import { app, go } from '../store.svelte'
  import { currentState } from '../game/scala40'
  import type { Match } from '../game/types'
  import Card from '../ui/Card.svelte'
  import Pip from '../ui/Pip.svelte'
  import Icon from '../ui/Icon.svelte'
  import { inIPhoneBrowser } from '../ui/device'
  import { plural } from '../ui/format'
  import { SUITS, suitOf } from '../ui/suits'

  const cuori = SUITS[1]!
  const date = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })

  const games = $derived(app.saved.matches.map((match) => ({ match, state: currentState(match) })))
  const finished = $derived(games.filter((g) => g.state.winner !== null))
  /** L'ultima partita in corso ha il pulsante grande; se ce ne sono altre stanno in cima all'elenco. */
  const [current, ...paused] = $derived(games.filter((g) => g.state.winner === null))
  const listed = $derived([...paused, ...finished])

  const nameOf = (match: Match, id: string | null) => match.players.find((p) => p.id === id)?.name ?? ''
  const seatOf = (match: Match, id: string | null) => match.players.findIndex((p) => p.id === id)
  const names = (match: Match) => match.players.map((p) => p.name).join(', ')
  const hands = (count: number) => plural(count, 'mano', 'mani')
</script>

<main class={{ conPartite: games.length > 0, inCorso: current }}>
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
    {#if current}
      <button class="principale riprendi" onclick={() => go(`/partita/${current.match.id}`)}>
        Continua la partita
        <small>{hands(current.state.handsPlayed)}: {names(current.match)}</small>
      </button>
    {/if}
    <div class="altri">
      <button class={current ? 'secondario' : 'principale'} onclick={() => go('/nuova')}>Nuova partita</button>
      {#if finished.length}
        <button class="secondario" onclick={() => go('/statistiche')}>Statistiche</button>
      {/if}
    </div>
  </nav>

  {#if listed.length}
    <section>
      <h2>{paused.length ? 'Altre partite' : 'Partite giocate'}</h2>
      <ul>
        {#each listed as { match, state } (match.id)}
          <li>
            <button onclick={() => go(`/partita/${match.id}`)}>
              {#if state.winner === null}
                <span class="seme coperta"></span>
                <span class="testo">
                  <strong>In corso, {hands(state.handsPlayed)}</strong>
                  <span>{names(match)}</span>
                </span>
              {:else}
                <span class="seme"><Pip suit={suitOf(seatOf(match, state.winner))} /></span>
                <span class="testo">
                  <strong>Vince {nameOf(match, state.winner)}</strong>
                  <span>{date.format(match.createdAt)}, {hands(state.handsPlayed)}</span>
                </span>
              {/if}
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <footer>
    {#if inIPhoneBrowser}
      <p>Per averla come app: tocca Condividi, poi Aggiungi alla schermata Home.</p>
    {/if}
    <button onclick={() => go('/scambio')}><Icon name="share" />Condividi e ricevi</button>
    {#if app.installPrompt}
      <button onclick={() => app.install()}><Icon name="install" />Installa l'app</button>
    {/if}
  </footer>
</main>

<style>
  /* Alta quanto lo schermo, mai di piu': la pagina non scorre e i comandi in fondo si vedono sempre.
     Le carte si rimpiccioliscono sugli schermi bassi; se le partite sono tante scorre solo l'elenco. */
  main {
    --c: clamp(4rem, 15dvh, 7.5rem);
    display: flex;
    flex-direction: column;
    height: 100dvh;
    padding: calc(clamp(0.75rem, 3.5dvh, 2.5rem) + env(safe-area-inset-top)) var(--bordo) env(safe-area-inset-bottom);
    text-align: center;
  }
  .conPartite { --c: clamp(3rem, 9.5dvh, 6.5rem); }
  .inCorso { --c: clamp(2.5rem, 8dvh, 6rem); }
  .inCorso .sotto { display: none; }
  main > * { flex: none; }

  .scala { position: relative; height: calc(var(--c) * 1.8); margin-bottom: clamp(0.5rem, 2dvh, 1.5rem); }
  .posto {
    position: absolute;
    left: 50%;
    top: calc(var(--c) / 6);
    width: var(--c);
    margin-left: calc(var(--c) / -2);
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

  h1 { font-size: clamp(2.5rem, 7.5dvh, 3.5rem); letter-spacing: -0.02em; }
  .sotto { margin-top: 0.25rem; color: var(--su-panno-tenue); font-size: 1.25rem; }

  main > nav { flex: 0 1 auto; display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.75rem; min-height: 3.75rem; margin-top: clamp(1rem, 3.5dvh, 2rem); padding-bottom: 4px; overflow-y: auto; }
  .altri { display: grid; gap: 0.75rem; }
  .inCorso .altri { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
  small, .testo span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  small { margin-top: 0.15rem; font: 500 1rem/1.3 var(--testo); }
  .riprendi { padding-block: 0.6rem; }

  footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    margin: auto calc(var(--bordo) * -1) 0;
    padding: 0.25rem var(--bordo);
    border-top: 1px solid rgb(246 240 220 / 0.18);
  }
  footer button { flex: 1 0 auto; display: flex; align-items: center; justify-content: center; gap: 0.55rem; min-height: 3.5rem; font-weight: 700; }
  footer p { width: 100%; padding-top: 0.6rem; font-size: 1rem; }

  /* Telefono di traverso o finestra bassissima: qui non ci sta tutto, e allora si scorre. */
  @media (max-height: 29rem) {
    main { height: auto; min-height: 100dvh; }
    main > section { flex: none; }
  }

  main > section { flex: 1 1 0; display: flex; flex-direction: column; min-height: 6.25rem; margin-top: clamp(0.5rem, 2.5dvh, 2rem); text-align: left; }
  h2 { font-size: 1.4rem; }
  ul { min-height: 0; padding-bottom: 1rem; overflow-y: auto; overscroll-behavior: contain; mask-image: linear-gradient(#000 calc(100% - 1.25rem), transparent); }
  li + li { border-top: 1px solid rgb(246 240 220 / 0.18); }
  li button { display: flex; align-items: center; gap: 0.85rem; width: 100%; min-height: 4rem; text-align: left; }
  .seme {
    flex: none;
    display: grid;
    place-items: center;
    width: 2.1rem;
    height: 2.75rem;
    border-radius: 0.3rem;
    background: var(--carta);
    font-size: 1.25rem;
  }
  .coperta { border: 0.2rem solid var(--carta); background: var(--bordeaux); }
  .testo { display: grid; min-width: 0; }
  .testo span { color: var(--su-panno-tenue); font-size: 1rem; }
</style>
