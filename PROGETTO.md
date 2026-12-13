# Ciak — Documentazione del progetto

Ciak è un archivio personale di cinema con una videoteca integrata. Per avviare lo sviluppo e consultare i comandi, parti dal [README](README.md). Per installare o aggiornare Ciak sul NAS, segui la [guida NAS](nas/LEGGIMI.md).

## Funzionalità e rotte

| Area | Rotte principali | Funzionalità |
| --- | --- | --- |
| Sala e ricerca | `/`, `/search`, `/explore` | Tendenze, raccolta personale e «Riprendi a guardare». Cerca ed Esplora condividono la stessa schermata, con ricerca dei titoli in italiano e inglese, filtri per tipo, voto, anno e lingua e schede per persone, studi e saghe. |
| Schede e saghe | `/title/:mediaType/:id`, `/saghe` | Trama, cast, trailer, disponibilità in Italia, stagioni ed episodi, modalità senza spoiler e ordine narrativo delle saghe. |
| Raccolta personale | `/lists/watchlist`, `/lists/in-progress`, `/lists/abandoned`, `/favorites`, `/liste`, `/diario` | Stati di visione, preferiti, liste tematiche, note, voti da 0,5 a 5 stelle e rivisioni. Il progresso degli episodi aggiorna lo stato della serie. |
| Condivisione | `/lista/:id`, `/watchlist/:userId`, `/consiglia/:mediaType/:id` | Liste e watchlist di sola lettura dopo l'attivazione da parte del proprietario, oltre ai link per consigliare un titolo. |
| Profilo e statistiche | `/profilo`, `/statistiche`, `/anno` | Gusti e abitudini di visione, distribuzione dei voti, generi, durata e riepilogo annuale. |
| Videoteca | `/streaming`, `/streaming/:fileId`, `/streaming/cineteca`, `/streaming/salute`, `/streaming/valigia`, `/streaming/anno`, `/streaming/dialoghi` | Raccolta dei video, lettore, Cineteca, diagnostica, copie da portare offline, riepilogo e dialoghi. |
| Uscite e guida | `/in-arrivo`, `/guida`, `/settings` | Avvisi sulle uscite, guida accessibile anche agli ospiti e impostazioni delle integrazioni. |

La ricerca rapida si apre con Ctrl+K o ⌘K da qualsiasi pagina. Consente di aprire titoli e pagine dell'app e mostra i titoli aperti di recente. Le rotte personali sono protette da `RequireAuth`. L'accesso usa email e password tramite Supabase Auth. [Mappa delle rotte](src/App.tsx) · [Ricerca rapida](src/components/RicercaUnica.tsx) · [Autenticazione](src/lib/auth.tsx)

### Videoteca e riproduzione

La videoteca riconosce film ed episodi a partire dai file e consente di correggere gli abbinamenti. Sul computer può leggere una cartella tramite File System Access sui browser che lo supportano. Negli altri browser si può scegliere una cartella per la visita corrente. Si possono anche aprire film singoli o collegare Jellyfin come server di casa, una volta per account.

Il lettore salva la posizione, gestisce le tracce audio disponibili e usa HLS.js quando serve per riprodurre i flussi. I sottotitoli possono arrivare dai file accanto al video, dal server di casa o da OpenSubtitles. TheIntroDB fornisce i tempi di sigle e titoli di coda quando disponibili. Il lettore prepara i sottotitoli dell'episodio successivo durante la visione. [Cartella locale](src/lib/cartellaLocale.ts) · [Jellyfin](src/lib/jellyfin.ts) · [Lettore](src/pages/StreamingPlayerPage.tsx)

## Architettura

| Percorso | Responsabilità |
| --- | --- |
| `src/main.tsx` e `src/App.tsx` | Avvio della SPA React, provider per autenticazione, identità, notifiche e raccolta, routing e caricamento delle schermate per rotta. |
| `src/pages/` e `src/components/` | Schermate e componenti riutilizzabili, con Tailwind CSS e stili globali. |
| `src/lib/` | Hook, logica applicativa, accesso ai dati, integrazioni e copie locali. `src/lib/tmdb.ts` riesporta i moduli del catalogo in `src/lib/tmdb/`. |
| `api/` e `server/` | Funzioni lato server e processo HTTP Node.js che serve la SPA e le API. Le funzioni esposte sono registrate in `server/funzioni.ts`. |
| `supabase/` e `nas/` | Schema PostgreSQL, policy di accesso, migrazioni, configurazione Docker Compose e backup. |
| `e2e/` e `.github/workflows/` | Test Playwright con mock, CI e pubblicazione dell'immagine Docker. |

In produzione il browser si collega a Ciak tramite HTTPS su Tailscale. Il server Node serve i file compilati e inoltra `/auth/v1/` e `/rest/v1/`, sulla stessa origine, a Supabase Auth e PostgREST. PostgreSQL conserva i dati personali. Il server inietta la configurazione pubblica nella pagina tramite `window.__CIAK__`. In sviluppo, `src/lib/configurazione.ts` legge invece le variabili pubbliche da Vite. [Server HTTP](server/ciak.ts) · [Configurazione](src/lib/configurazione.ts) · [Docker Compose](nas/docker-compose.yaml)

Il catalogo è alimentato da TMDB. La raccolta personale ha una copia di riserva per l'uso offline. Le copie degli elenchi e degli abbinamenti della videoteca usano IndexedDB, mentre la Sala conserva in `localStorage` l'ultimo «Riprendi a guardare» finché arrivano i dati aggiornati. Il service worker tiene fuori dalla cache API, autenticazione e dati Supabase. [Copia della raccolta](src/lib/offlineCache.ts) · [Copie della videoteca](src/lib/copieVideoteca.ts) · [Service worker](public/sw.js)

### API e integrazioni

| API | Utilizzo |
| --- | --- |
| `/api/tmdb` | Proxy del catalogo con elenco di percorsi consentiti. |
| `/api/riassunto`, `/api/saga-order` | Riassunti e ordine narrativo con Anthropic. Entrambe verificano il token Supabase e applicano un limite giornaliero per utente tramite `consume_ai_credit`. |
| `/api/sottotitoli`, `/api/sigle` | Sottotitoli da OpenSubtitles e tempi di sigle e titoli di coda da TheIntroDB. |
| `/api/copertina-gioco` | Copertine dei giochi da SteamGridDB. |
| `/api/check-releases` | Controllo pianificato delle nuove uscite e invio di avvisi Web Push. |

La pagina `/premi` legge gli elenchi dei premi da Wikidata e usa gli ID TMDB per le schede. [Registro delle API](server/funzioni.ts) · [Premi](src/lib/premi.ts)

### Tassonomia del catalogo

TMDB distingue film e serie (`movie` e `tv`). Ciak conserva anche `anime` e `cartoon` fra i propri tipi. Il genere di animazione e la lingua originale distinguono anime giapponesi e altri cartoni nei risultati di ricerca per nome. La navigazione per categoria usa filtri TMDB dedicati. Usa il tipo insieme all'ID per identificare un titolo, perché un film e una serie possono avere lo stesso ID numerico. [Filtri di ricerca](src/lib/filtriRicerca.ts) · [Moduli TMDB](src/lib/tmdb/)

## Database e operazioni sul NAS

Lo schema richiesto dal codice è **v26**. Su un database vuoto parti da `schema.sql` e applica i file `schema_vN_*.sql` in ordine numerico. Su un'installazione esistente applica dal SQL Editor del NAS le migrazioni mancanti. Il registro `schema_version` e `SCHEMA_RICHIESTO` consentono a `SchemaBanner` di segnalare quando il NAS è indietro rispetto all'app. [Versione richiesta](src/lib/schemaVersion.ts) · [File SQL](supabase/)

| Versioni | Cosa introducono |
| --- | --- |
| Base–v5 | Titoli e preferenze, profilo e trofei, preferiti di persone e studi, liste, diario e progresso degli episodi. |
| v6–v10 | Avvisi sulle uscite, Web Push, cache storica della ricerca per canzone, crediti AI e voti a mezza stella. |
| v11–v17 | Identità, condivisione di liste e watchlist, rivisioni, trailer personalizzati, versione dello schema e diagnostica client. |
| v18–v23 | Dati della videoteca, copertine delle liste e saghe personalizzate. La v19 introduceva i token Drive, rimossi dalla v23. |
| v24–v26 | Sottogeneri scelti dall'utente, collegamento a Jellyfin e titoli rimossi da «Continua a guardare». |

Le policy Row Level Security proteggono le righe personali. Le liste pubbliche hanno policy di sola lettura dedicate. La watchlist condivisa passa da `get_public_watchlist` e richiede l'attivazione esplicita da parte del proprietario.

Il backup notturno sul NAS produce una copia SQL del database. L'esportazione dalle Impostazioni raccoglie in un file i dati personali selezionati da `TABELLE_ESPORTATE`, tra cui diario, liste, abbinamenti della videoteca e progressi. Il dump del NAS è il riferimento per ripristinare il database. [Backup e ripristino](nas/LEGGIMI.md#ogni-giorno) · [Esportazione](src/lib/exportData.ts)

GitHub Actions pubblica l'immagine a ogni aggiornamento di `main`. Il servizio di aggiornamento del NAS scarica l'immagine, mentre le migrazioni restano un passaggio manuale. [Workflow dell'immagine](.github/workflows/immagine.yml)

## Stabilità dei test E2E della videoteca

Il 13 dicembre 2026 la PR #392 ha stabilizzato due test intermittenti intervenendo sulle fixture e sulla sincronizzazione di Playwright. [PR #392](https://github.com/Baldborne94/Ciak/pull/392)

- **Conto alla rovescia in Cineteca.** Il test avanza l'orologio di Playwright fino al caricamento del DVD, poi di 400 ms alla volta per verificare le cifre **3 → 2 → 1** nell'ordine. Il clic resta un gesto reale del browser e il test continua a verificare lo schermo intero e il passaggio al lettore. [Test Cineteca](e2e/negozio.spec.ts)
- **Lettore di Shōgun.** Il test usa i primi due episodi già riconosciuti e attende la pagina vuota che chiude il caricamento dell'archivio. Una volta aperto S1E1, verifica che il lettore proponga S1E2 e che le richieste a `user_streaming` includano entrambe le letture attese, quella del file corrente e quella degli episodi della serie, escludendo richieste all'intero archivio. [Test lettore](e2e/streaming.spec.ts)
- **Esiti della suite.** In locale, 400 test E2E su 400 sono passati in Chrome senza retry. Nella verifica mirata sono passate anche tutte le 20 esecuzioni, dieci per test con sei worker e senza retry. La CI della PR ha riportato 400 test E2E superati. Dopo il merge, la CI su `main` e la pubblicazione dell'immagine per il NAS sono riuscite. [CI della PR](https://github.com/Baldborne94/Ciak/actions/runs/49146077510) · [CI su main](https://github.com/Baldborne94/Ciak/actions/runs/49146782434) · [Immagine NAS](https://github.com/Baldborne94/Ciak/actions/runs/49146782460)
- **Verifica sul NAS.** La versione servita era `16979d04ef1f`. In Chrome, la Cineteca ha mostrato **3 → 2 → 1** nell'ordine prima di aprire il lettore. Da **Shōgun S1E3** il lettore ha proposto **S1E4**. Il flusso video è stato bloccato temporaneamente e il lettore è rimasto a **0:00**, preservando i progressi salvati. Il blocco è stato rimosso dopo il ritorno in Cineteca.

## Storia del progetto

- **CineVault** era il nome iniziale. Le prime versioni hanno introdotto il catalogo TMDB, le liste personali, la ricerca bilingue e il sistema di trofei e temi. Le tabelle storiche restano documentate nelle migrazioni.
- Il progetto ha aggiunto diario e rivisioni, progresso degli episodi, condivisione, statistiche e funzioni AI. Le schermate attuali sono quelle registrate in `src/App.tsx`.
- Il passaggio al NAS ha riunito applicazione, database e backup nello stesso ambiente. La videoteca è passata da Google Drive a file locali e Jellyfin.
- Il lavoro più recente nel repository riguarda il lettore, il riconoscimento degli episodi, le copie locali della videoteca e la paginazione delle tabelle nell'esportazione dei dati personali.

### Idee da valutare

La roadmap precedente proponeva un'interfaccia dedicata alle preferenze personali e un filtro per paese nella ricerca dei titoli. La tabella `user_preferences` è già nello schema. La ricerca offre già anno e lingua, oltre a tipo e voto, e l'app include già la guida e la ricerca rapida da tastiera.

Il repository Git conserva la cronologia delle modifiche. I dati del catalogo sono forniti da [TMDB](https://www.themoviedb.org).
