<script lang="ts">
  import { app, go } from '../store.svelte'
  import { computeStats } from '../game/stats'
  import Crown from '../ui/Crown.svelte'
  import { decimal, percent, plural } from '../ui/format'

  let { playerKey }: { playerKey: string } = $props()

  const stats = $derived(computeStats(app.saved.matches))
  const p = $derived(stats.players.find((x) => x.key === playerKey))
  const first = $derived(p !== undefined && p.wins > 0 && p.wins === stats.players[0]!.wins)
</script>

<header>
  <button class="discreto" onclick={() => go('/statistiche')}>Statistiche</button>
  <h1>{p?.name ?? 'Giocatore'}{#if first}<Crown />{/if}</h1>
  {#if p}
    <p>
      {p.wins === 0 ? 'Ancora nessuna vittoria' : `Ha vinto ${plural(p.wins, 'volta', 'volte')}`} su {plural(p.matches, 'partita', 'partite')}{first ? ': più di tutti' : ''}.
    </p>
  {/if}
</header>

<main>
  {#if !p}
    <p class="stacco">Non ci sono partite finite con questo nome.</p>
  {:else}
    <dl class="foglio">
      <div><dt>Partite vinte</dt><dd>{percent(p.wins, p.matches)}</dd></div>
      <div><dt>Mani chiuse</dt><dd>{p.closed} <small>su {p.hands}</small></dd></div>
      <div><dt>Punti presi a mano</dt><dd>{decimal(p.points / p.hands)}</dd></div>
      <div><dt>Mani senza aprire</dt><dd>{p.notOpened}</dd></div>
      <div><dt>Rientri</dt><dd>{p.reentries}</dd></div>
      <div><dt>Vittorie di fila, la serie migliore</dt><dd>{p.bestStreak}</dd></div>
      {#if p.streak > 1}<div><dt>Vittorie di fila, adesso</dt><dd>{p.streak}</dd></div>{/if}
    </dl>

    <section class="stacco">
      <h2>Testa a testa</h2>
      <p class="aiuto">Quante volte arriva davanti, giocando insieme.</p>
      <ul>
        {#each p.rivals as r (r.key)}
          <li>
            <span class="contro">Con {r.name}</span>
            <span class="conto"><b>{r.ahead}</b> su {r.matches}</span>
            <span class="barra" aria-hidden="true"><i style:--quota={r.ahead / r.matches}></i></span>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
</main>

<style>
  header { padding: calc(0.75rem + env(safe-area-inset-top)) var(--bordo) 0; }
  header .discreto { margin-left: -0.5rem; }
  h1 { display: flex; align-items: center; gap: 0.6rem; font-size: 2.25rem; letter-spacing: -0.01em; overflow-wrap: anywhere; }
  h1 :global(svg) { font-size: 2rem; }
  header p, .aiuto { margin-top: 0.25rem; color: var(--su-panno-tenue); }
  h2 { font-size: 1.35rem; }
  main { flex: 1; display: grid; align-content: start; gap: 2rem; padding: 1.5rem 0 calc(2rem + env(safe-area-inset-bottom)); }
  .stacco { margin-inline: var(--bordo); }

  .foglio {
    --q: 0.95rem;
    margin: 0;
    background:
      linear-gradient(var(--quadretti) 1px, transparent 1px) 0 0 / var(--q) var(--q),
      linear-gradient(90deg, var(--quadretti) 1px, transparent 1px) 0 0 / var(--q) var(--q),
      var(--foglio);
    color: var(--inchiostro);
    box-shadow: 0 0.3rem 1rem rgb(0 20 10 / 0.35);
  }
  .foglio div { display: flex; align-items: center; justify-content: space-between; gap: 1rem; height: calc(var(--q) * 3); padding-inline: var(--bordo); }
  dd { margin: 0; font: 650 1.5rem/1 var(--indice); white-space: nowrap; }
  dd small { color: var(--inchiostro-tenue); font: 400 1rem var(--testo); }

  ul { margin-top: 0.5rem; }
  li { display: grid; grid-template-columns: 1fr auto; align-items: baseline; gap: 0.35rem 1rem; padding: 0.65rem 0; }
  .contro { font-weight: 500; overflow-wrap: anywhere; }
  .conto { color: var(--su-panno-tenue); }
  .conto b { color: var(--su-panno); font: 650 1.4rem/1 var(--indice); }
  .barra { grid-column: 1 / -1; height: 0.5rem; border-radius: 0.25rem; background: rgb(246 240 220 / 0.18); overflow: hidden; }
  .barra i { display: block; height: 100%; width: calc(var(--quota) * 100%); border-radius: 0 0.25rem 0.25rem 0; background: var(--ottone); }
</style>
