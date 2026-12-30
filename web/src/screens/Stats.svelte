<script lang="ts">
  import { app, go } from '../store.svelte'
  import { computeStats } from '../game/stats'
  import Back from '../ui/Back.svelte'
  import Crown from '../ui/Crown.svelte'
  import { decimal, percent, plural } from '../ui/format'
  import SoloStats from './SoloStats.svelte'

  const GAMES = [['scala40', 'Scala 40', '/statistiche'], ['solitario', 'Solitario', '/numeri/solitario'], ['poker', 'Poker', '/numeri/poker']] as const
  let { game }: { game: (typeof GAMES)[number][0] } = $props()

  const stats = $derived(computeStats(app.saved.matches))
  const most = $derived(Math.max(1, ...stats.players.map((p) => p.wins)))
  const best = $derived(stats.players[0]?.wins ?? 0)
  const day = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
  const open = (key: string) => go(`/statistiche/${encodeURIComponent(key)}`)
</script>

<header>
  <Back />
  <h1>Statistiche</h1>
  <nav aria-label="Gioco">
    {#each GAMES as [key, title, path] (key)}
      <button aria-current={game === key ? 'page' : undefined} onclick={() => go(path, true)}>{title}</button>
    {/each}
  </nav>
  {#if game === 'scala40' && stats.matches}
    <p>{plural(stats.matches, 'partita finita', 'partite finite')}, {plural(stats.hands, 'mano', 'mani')} in tutto.</p>
  {/if}
</header>

<main>
  {#if game !== 'scala40'}
    <div class="solo"><SoloStats {game} /></div>
  {:else if stats.matches === 0}
    <p class="vuoto">Qui arrivano vittorie, medie e primati appena finite la prima partita.</p>
    <button class="principale" onclick={() => go('/nuova')}>Nuova partita</button>
  {:else}
    <section>
      <h2>Vittorie</h2>
      <!-- Ogni carta è una vittoria: la fila più lunga occupa tutta la larghezza, le altre in proporzione. -->
      <ol class="vittorie" style:--massimo={most}>
        {#each stats.players as p, row (p.key)}
          <li>
            <button onclick={() => open(p.key)} aria-label="{p.name}: {plural(p.wins, 'vittoria', 'vittorie')} su {plural(p.matches, 'partita', 'partite')}. Apri i suoi numeri">
              <span class="nome">{p.name}{#if p.wins === best}<Crown />{/if}</span>
              <span class="quante">{p.wins}</span>
              <span class="fila" aria-hidden="true">
                {#each { length: p.wins } as _, i (i)}<i style:--k={i} style:--riga={row}></i>{/each}
              </span>
            </button>
          </li>
        {/each}
      </ol>
    </section>

    <section class="foglio">
      <table>
        <thead>
          <tr><th scope="col">Giocatore</th><th scope="col">Partite</th><th scope="col">Vinte</th><th scope="col">Chiuse</th><th scope="col">Media</th></tr>
        </thead>
        <tbody>
          {#each stats.players as p (p.key)}
            <tr>
              <th scope="row"><button onclick={() => open(p.key)}>{p.name}</button></th>
              <td>{p.matches}</td>
              <td>{percent(p.wins, p.matches)}</td>
              <td>{percent(p.closed, p.hands)}</td>
              <td>{decimal(p.points / p.hands)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      <p>Chiuse: le mani finite con 0. Media: punti presi a mano, meno sono meglio è.</p>
    </section>

    <section>
      <h2>Primati</h2>
      <dl>
        {#if stats.bestStreak}
          <div><dt>Più vittorie di fila</dt><dd>{stats.bestStreak.name}, {stats.bestStreak.wins}</dd></div>
        {/if}
        {#if stats.lowestWin}
          <div><dt>Vittoria con meno punti</dt><dd>{stats.lowestWin.name}, {stats.lowestWin.points}</dd></div>
        {/if}
        {#if stats.longest}
          <div><dt>Partita più lunga</dt><dd>{plural(stats.longest.hands, 'mano', 'mani')}<small>{day.format(stats.longest.at)}</small></dd></div>
        {/if}
      </dl>
    </section>
  {/if}
</main>

<style>
  header { padding: calc(0.75rem + env(safe-area-inset-top)) var(--bordo) 0; }
  h1 { margin-top: 0.75rem; font-size: 2.25rem; letter-spacing: -0.01em; }
  nav { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 0.25rem; margin-top: 0.75rem; padding: 0.25rem; border-radius: 0.9rem; background: rgb(4 30 19 / 0.45); }
  nav button { min-height: 2.6rem; border-radius: 0.7rem; font-weight: 500; }
  nav button[aria-current] { background: var(--carta); color: var(--inchiostro); font-weight: 700; }
  header p { margin-top: 0.75rem; color: var(--su-panno-tenue); }
  h2 { font-size: 1.35rem; }
  main { flex: 1; display: grid; align-content: start; gap: 2rem; padding: 1.5rem 0 calc(2rem + env(safe-area-inset-bottom)); }
  main > :not(.foglio) { margin-inline: var(--bordo); }
  main > .principale { width: auto; }
  .solo { display: grid; gap: 2rem; }
  .vuoto { font-size: 1.25rem; }

  .vittorie { margin-top: 0.35rem; }
  .vittorie li + li { border-top: 1px solid rgb(246 240 220 / 0.18); }
  .vittorie button { display: grid; grid-template-columns: 1fr auto; align-items: center; row-gap: 0.4rem; width: 100%; padding: 0.7rem 0; text-align: left; }
  .nome { display: flex; align-items: center; gap: 0.5rem; min-width: 0; font-size: 1.25rem; font-weight: 500; overflow-wrap: anywhere; }
  .quante { font: 650 1.7rem/1 var(--indice); }
  .fila {
    --carta-l: 1.35rem;
    position: relative;
    grid-column: 1 / -1;
    container-type: inline-size;
    height: 1.89rem;
  }
  .fila:empty { display: none; }
  .fila i {
    --passo: min(1.05rem, (100cqw - var(--carta-l)) / max(1, var(--massimo) - 1));
    position: absolute;
    left: calc(var(--k) * var(--passo));
    width: var(--carta-l);
    height: 100%;
    border-radius: 0.2rem;
    border: 0.13rem solid var(--carta);
    background: var(--bordeaux);
    box-shadow: 0 0 0 1px rgb(8 48 31 / 0.75), 0 0.15rem 0.3rem rgb(0 20 10 / 0.35);
    animation: cala 0.4s cubic-bezier(0.2, 0.8, 0.3, 1) backwards calc(0.1s + var(--riga) * 0.06s + min(var(--k) * 0.025s, 0.5s));
  }
  @keyframes cala { from { transform: translate(3rem, -1.5rem) rotate(25deg); opacity: 0; } }

  /* Il foglio a quadretti, come in partita: una riga ogni tre quadretti. */
  .foglio {
    --q: 0.95rem;
    padding: calc(var(--q) * 0.5) 0 var(--q);
    background:
      linear-gradient(var(--quadretti) 1px, transparent 1px) 0 0 / var(--q) var(--q),
      linear-gradient(90deg, var(--quadretti) 1px, transparent 1px) 0 0 / var(--q) var(--q),
      var(--foglio);
    color: var(--inchiostro);
    box-shadow: 0 0.3rem 1rem rgb(0 20 10 / 0.35);
  }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td { height: calc(var(--q) * 3); padding: 0 0.15rem; text-align: right; font-weight: 400; }
  th:first-child { width: 32%; padding-left: var(--bordo); text-align: left; }
  th:last-child, td:last-child { padding-right: var(--bordo); }
  thead th { height: calc(var(--q) * 2); color: var(--inchiostro-tenue); font-size: 1rem; }
  td { font: 600 1.3rem var(--indice); }
  tbody button { display: block; width: 100%; height: calc(var(--q) * 3); overflow: hidden; text-align: left; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; }
  .foglio p { margin: 0.5rem var(--bordo) 0; padding: 0.15rem 0.35rem; background: var(--foglio); color: var(--inchiostro-tenue); font-size: 1rem; }

  dl { margin: 0.35rem 0 0; }
  dl div { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; padding: 0.65rem 0; }
  dl div + div { border-top: 1px solid rgb(246 240 220 / 0.18); }
  dt { color: var(--su-panno-tenue); }
  dd { margin: 0; text-align: right; font-weight: 700; overflow-wrap: anywhere; }
  dd small { display: block; color: var(--su-panno-tenue); font-weight: 400; font-size: 1rem; }
</style>
