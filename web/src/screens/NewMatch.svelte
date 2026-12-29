<script lang="ts">
  import { flip } from 'svelte/animate'
  import { prefersReducedMotion } from 'svelte/motion'
  import { app, go, newId } from '../store.svelte'
  import { DEFAULT_RULES, MAX_PLAYERS, MIN_PLAYERS } from '../game/scala40'
  import type { Player } from '../game/types'
  import Pip from '../ui/Pip.svelte'
  import { suitOf } from '../ui/suits'

  const LIMITS = [101, 151, 201]
  const REENTRIES = [[0, 'Nessuno'], [1, '1'], [2, '2'], [3, '3'], [null, 'Senza limite']] as const

  let players = $state<Player[]>([])
  let typedName = $state('')
  let firstDealer = $state<string | null>(null)
  let limit = $state(LIMITS.includes(app.saved.limit) ? app.saved.limit : 0)
  let customLimit = $state(LIMITS.includes(app.saved.limit) ? '' : String(app.saved.limit))
  let maxReentries = $state(app.saved.maxReentries)

  const same = (a: string, b: string) => a.localeCompare(b, 'it', { sensitivity: 'base' }) === 0
  const isSeated = (name: string) => players.some((p) => same(p.name, name))

  const known = $derived(app.saved.names.filter((n) => !isSeated(n)))
  const full = $derived(players.length >= MAX_PLAYERS)
  const nameTaken = $derived(isSeated(typedName.trim()))
  const dealer = $derived(players.find((p) => p.id === firstDealer) ?? players[0])
  const chosenLimit = $derived(limit || Number(customLimit))
  const limitOk = $derived(Number.isInteger(chosenLimit) && chosenLimit >= 20 && chosenLimit <= 2000)
  const missing = $derived(
    players.length < MIN_PLAYERS ? 'Servono almeno due giocatori'
    : !limitOk ? 'Scegli un limite tra 20 e 2000'
    : null)

  function seat(name: string) {
    const clean = name.trim().replace(/\s+/g, ' ')
    if (!clean || full || isSeated(clean)) return
    players.push({ id: newId(), name: clean })
    typedName = ''
  }

  function moveUp(index: number) {
    const [player] = players.splice(index, 1)
    players.splice(index - 1, 0, player!)
  }

  function start() {
    if (missing || !dealer) return
    const id = newId()
    app.addMatch({
      id,
      game: 'scala40',
      createdAt: Date.now(),
      players: $state.snapshot(players),
      firstDealer: dealer.id,
      rules: { ...DEFAULT_RULES, limit: chosenLimit, maxReentries },
      events: [],
    })
    go(`/partita/${id}`, true)
  }
</script>

<header>
  <button class="discreto" onclick={() => go('/')}>Indietro</button>
  <h1>Nuova partita</h1>
</header>

<main>
  <section>
    <h2>Chi gioca?</h2>
    {#if players.length}
      <p class="aiuto">Mettili in ordine di posto, in senso orario.</p>
      <ol>
        {#each players as player, i (player.id)}
          <li animate:flip={{ duration: prefersReducedMotion.current ? 0 : 220 }}>
            <span class="seme"><Pip suit={suitOf(i)} /></span>
            <span class="nome">{player.name}</span>
            <button aria-label="Sposta su {player.name}" disabled={i === 0} onclick={() => moveUp(i)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
            </button>
            <button aria-label="Togli {player.name}" onclick={() => players.splice(i, 1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </li>
        {/each}
      </ol>
    {/if}

    {#if full}
      <p class="aiuto">Il tavolo è pieno: si gioca al massimo in {MAX_PLAYERS}.</p>
    {:else}
      <form onsubmit={(e) => { e.preventDefault(); seat(typedName) }}>
        <input
          bind:value={typedName}
          aria-label="Nome del giocatore"
          placeholder="Nome"
          maxlength="16"
          autocomplete="off"
          autocapitalize="words"
          enterkeyhint="done"
        />
        <button disabled={!typedName.trim() || nameTaken}>Aggiungi</button>
      </form>
      {#if nameTaken}<p class="aiuto" role="status">{typedName.trim()} è già al tavolo.</p>{/if}
      {#if known.length}
        <div class="scelte" role="group" aria-label="Giocatori già usati">
          {#each known as name (name)}
            <button class="scelta" onclick={() => seat(name)}>{name}</button>
          {/each}
        </div>
      {/if}
    {/if}
  </section>

  {#if players.length >= MIN_PLAYERS}
    <section>
      <h2 id="mazzo">Chi dà le carte per primo?</h2>
      <div class="scelte" role="group" aria-labelledby="mazzo">
        {#each players as player (player.id)}
          <button class="scelta" aria-pressed={dealer?.id === player.id} onclick={() => (firstDealer = player.id)}>
            {player.name}
          </button>
        {/each}
      </div>
    </section>
  {/if}

  <section>
    <h2 id="limite">A quanto si esce?</h2>
    <div class="scelte" role="group" aria-labelledby="limite">
      {#each LIMITS as value (value)}
        <button class="scelta" aria-pressed={limit === value} onclick={() => (limit = value)}>{value}</button>
      {/each}
      <button class="scelta" aria-pressed={limit === 0} onclick={() => (limit = 0)}>Altro</button>
      {#if limit === 0}
        <input class="numero" bind:value={customLimit} inputmode="numeric" maxlength="4" aria-label="Punti per uscire" placeholder="Punti" />
      {/if}
    </div>
  </section>

  <section>
    <h2 id="rientri">Quanti rientri a testa?</h2>
    <div class="scelte" role="group" aria-labelledby="rientri">
      {#each REENTRIES as [value, label] (label)}
        <button class="scelta" aria-pressed={maxReentries === value} onclick={() => (maxReentries = value)}>{label}</button>
      {/each}
    </div>
  </section>
</main>

<footer>
  {#if missing}<p class="aiuto">{missing}</p>{/if}
  <button class="principale" disabled={missing !== null} onclick={start}>Inizia la partita</button>
</footer>

<style>
  header { padding: calc(0.75rem + env(safe-area-inset-top)) var(--bordo) 0; }
  header .discreto { margin-left: -0.5rem; }
  h1 { font-size: 2.25rem; letter-spacing: -0.01em; }
  h2 { font-size: 1.35rem; }
  main { flex: 1; display: grid; align-content: start; gap: 2rem; padding: 1.5rem var(--bordo); }
  .aiuto { color: var(--su-panno-tenue); }

  ol { display: grid; gap: 0.4rem; margin-top: 0.6rem; }
  li {
    display: flex;
    align-items: center;
    height: 3.25rem;
    padding-left: 0.9rem;
    border-radius: 0.5rem;
    background: var(--carta);
    color: var(--inchiostro);
  }
  .seme { font-size: 1.3rem; }
  .nome { flex: 1; min-width: 0; margin-left: 0.75rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 1.25rem; font-weight: 500; }
  li button { display: grid; place-items: center; width: 3rem; height: 100%; }
  li button:disabled { opacity: 0.25; }
  li svg { width: 1.4rem; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }

  form { display: flex; gap: 0.5rem; margin-top: 0.75rem; }
  input {
    min-width: 0;
    height: 3.25rem;
    padding: 0 0.9rem;
    border: 2px solid rgb(246 240 220 / 0.45);
    border-radius: 0.5rem;
    background: rgb(4 30 19 / 0.35);
    font-size: 1.25rem;
  }
  input::placeholder { color: var(--su-panno-tenue); opacity: 1; }
  form input { flex: 1; }
  form button { padding: 0 1.1rem; border-radius: 0.5rem; background: var(--su-panno); color: var(--inchiostro); font-weight: 700; }
  form button:disabled { opacity: 0.45; }
  .numero { width: 6rem; height: 2.9rem; }

  .scelte { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.75rem; }
  .scelta {
    min-width: 3.25rem;
    min-height: 2.9rem;
    padding: 0 1rem;
    border: 2px solid rgb(246 240 220 / 0.45);
    border-radius: 0.5rem;
    font-weight: 500;
  }
  .scelta[aria-pressed='true'] { border-color: var(--carta); background: var(--carta); color: var(--inchiostro); font-weight: 700; }

  footer {
    position: sticky;
    bottom: 0;
    padding: 0.75rem var(--bordo) calc(1.1rem + env(safe-area-inset-bottom));
    background: linear-gradient(transparent, var(--panno-ombra) 35%);
    text-align: center;
  }
  footer .aiuto { margin-bottom: 0.4rem; }
  /* La sfumatura copre le scelte sotto: i tocchi li prende solo il pulsante. */
  footer { pointer-events: none; }
  footer .principale { pointer-events: auto; }
</style>
