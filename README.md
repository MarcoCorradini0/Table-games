# Scaletta

Il segnapunti di famiglia per Scala 40. Si gioca con le carte vere: qui si segnano solo punti,
uscite, rientri e vittorie. Funziona sul telefono anche senza rete e si installa dalla pagina
("Aggiungi alla schermata Home"). Da soli si gioca al solitario (Klondike) e a poker (Texas Hold'em) contro il computer.

## Regole di casa

- Chi chiude fa 0. Gli altri scrivono i punti che hanno in mano (li contano loro).
- Chi non ha aperto paga 100.
- Limite per uscire e numero di rientri si scelgono a inizio partita.
- Chi esce e rientra riparte con i punti decisi al tavolo (sotto il limite).
- Quando resta uno solo sotto il limite la partita finisce e vince, anche se altri avevano rientri.
- È in vantaggio (coroncina) chi ha meno punti tra chi è in gioco; a pari punti ce l'hanno tutti e due.
- Il mazzo gira in senso orario tra chi è in gioco; inizia chi viene dopo il mazziere.

## In locale (serve solo Docker)

```powershell
docker compose up
```

Poi apri <http://localhost:5180>.

Test, controllo dei tipi e build:

```powershell
docker compose run --rm web npm test
docker compose run --rm web npm run check
docker compose run --rm web npm run build
```

## Pubblicazione

Ogni push su `main` che tocca `web/` fa partire `.github/workflows/pages.yml`: test, controllo dei
tipi e build insieme, poi la pagina va su GitHub Pages. Se qualcosa fallisce resta online la
versione di prima. Chi ha installato l'app riceve la versione nuova quando la riapre con la rete: si
scarica in sottofondo e si attiva sulla schermata iniziale, mai durante una partita.
Serve una volta sola: Settings → Pages → Source: **GitHub Actions**.

## Com'è fatto

- `web/src/game/`: le regole, senza grafica, con i test. Una partita è l'elenco di quello che è
  successo (mani, rientri, rinunce): totali, turni e vincitore si ricalcolano sempre da lì.
- `web/src/game/stats.ts`: le statistiche, ricalcolate ogni volta dalle partite finite. Una persona si
  riconosce dal nome (maiuscole e accenti non contano).
- `web/src/game/share.ts`: le partite dentro un link, una o tutte insieme (circa 140 caratteri l'una).
  Quello che arriva da fuori viene controllato e rigiocato con le regole prima di tenerlo.
- `web/src/game/holdem.ts`: le regole del torneo di poker (bui, puntate, piatti). `poker.ts` dà il
  valore alle mani.
- `web/src/game/bot.ts`: gli avversari. Ricevono solo quello che vedrebbe una persona seduta al loro
  posto: niente carte degli altri, niente mazzo.
- `web/src/game/klondike.ts`: il solitario. Anche qui si salvano solo il mazzo e le mosse.
- `web/src/game/solver.ts`: gioca il solitario da solo. Serve a distribuire solo partite che si possono
  vincere e a dare aiuti che portano alla vittoria. Se non trova una strada non è detto che non ci sia.
- `web/src/screens/`: inizio, nuova partita, partita, statistiche, invia e ricevi, partite ricevute.
- `web/src/ui/`: carte, tastierino, finestre, vittoria. Le figure in `ui/figure/` sono disegni di
  [Dmitry Fomin](https://commons.wikimedia.org/wiki/Category:SVG_English_pattern_playing_cards), di
  pubblico dominio (CC0), ricolorati per Scaletta.
- Lo stile: le carte sono carte vere, tutto il resto è vetro. Lastre, bottoni e colori stanno in `web/src/app.css`,
  il panno con i semi sfocati in `web/src/ui/sfondo.svg`. Quello che è scelto è una tessera bianca, il
  pulsante principale è ambra.
- `web/src/storage.ts`: salvataggio sul telefono (`localStorage`).

Svelte 5, TypeScript, Vite. I dati escono dal telefono solo quando invii un link. Le partite stanno
dopo il `#`: il browser non le manda a nessun server.

## Tappe

- [x] Partita completa sul telefono
- [x] Statistiche: vittorie, medie, primati, testa a testa
- [x] Inviare una partita, o tutte, con un link
- [x] Solitario
- [x] Poker contro il computer
- [ ] Più avanti: server condiviso (Render o il portatile di casa) che si riempie da solo da una
      copia, app Android (APK o Play Store), altri giochi
