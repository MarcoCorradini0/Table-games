# Segnapunti

Il segnapunti di famiglia per Scala 40. Si gioca con le carte vere: qui si segnano solo punti,
uscite, rientri e vittorie. Funziona sul telefono anche senza rete e si installa dalla pagina
("Aggiungi a schermata Home").

## Regole di casa

- Chi chiude fa 0. Gli altri scrivono i punti che hanno in mano (li contano loro).
- Chi non ha aperto paga 100.
- Limite per uscire e numero di rientri si scelgono a inizio partita.
- Chi esce e rientra riparte con i punti decisi al tavolo (sotto il limite).
- Quando resta uno solo sotto il limite la partita finisce e vince, anche se altri avevano rientri.
- Il mazzo gira in senso orario tra chi è in gioco; inizia chi viene dopo il mazziere.

## In locale (serve solo Docker)

```powershell
docker compose up
```

Poi apri <http://localhost:5180>. Test, controllo dei tipi e build:

```powershell
docker compose run --rm web npm test
docker compose run --rm web npm run check
docker compose run --rm web npm run build
```

## Pubblicazione

Ogni push su `main` che tocca `web/` fa partire `.github/workflows/pages.yml`: test, controllo dei
tipi e build insieme, poi la pagina va su GitHub Pages. Se qualcosa fallisce resta online la
versione di prima. Serve una volta sola: Settings → Pages → Source: **GitHub Actions**.

## Com'è fatto

- `web/src/game/`: le regole, senza grafica, con i test. Una partita è l'elenco di quello che è
  successo (mani, rientri, rinunce): totali, turni e vincitore si ricalcolano sempre da lì.
- `web/src/screens/`: inizio, nuova partita, partita.
- `web/src/ui/`: carte, tastierino, finestre, vittoria.
- `web/src/storage.ts`: salvataggio sul telefono (`localStorage`).

Svelte 5, TypeScript, Vite. Nessun dato esce dal telefono.

## Tappe

- [x] Partita completa sul telefono
- [ ] Partite condivise con un link unico: chi ha il link vede e segna, niente account né gruppi
      (Ktor su Render, database Neon)
- [ ] Statistiche
- [ ] App Android (APK o Play Store), altri giochi
