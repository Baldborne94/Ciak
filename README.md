# 🎬 Ciak

Ciak è un archivio personale di cinema con una videoteca per i propri video. Esplora film, serie TV, anime e cartoni con i dati di TMDB, registra le visioni e guarda i tuoi file dal disco o da Jellyfin. L'app, il database e i backup girano sul NAS di casa.

## Funzionalità

- **Sala e catalogo.** Titoli in tendenza, ricerca e filtri per tipo, con voto, anno e lingua dove applicabili, schede con cast, trailer, disponibilità in streaming in Italia, stagioni ed episodi. Apri la ricerca rapida da qualsiasi pagina con Ctrl+K o ⌘K.
- **Raccolta personale.** Stati di visione, preferiti, voti da 0,5 a 5 stelle, diario con rivisioni e progresso degli episodi. Le liste personali e la watchlist si possono condividere in sola lettura.
- **Videoteca.** Riproduzione di file locali o di Jellyfin, ripresa della visione, sottotitoli e passaggio all'episodio successivo. La Cineteca organizza i titoli disponibili e la Valigia aiuta a portarli offline.
- **Strumenti.** Statistiche, riepiloghi annuali, avvisi sulle uscite, guida per iniziare e funzioni Claude per i riassunti e l'ordine narrativo delle saghe.
- **Accesso e dati.** Email e password tramite Supabase Auth. Il recupero via email richiede la configurazione SMTP del NAS. Dalle Impostazioni si possono esportare i dati personali.

## Avvio in sviluppo

Servono Node.js e npm. La CI usa Node 20 e l'immagine Docker usa Node 22.

1. Installa le dipendenze con `npm ci`.
2. Copia [`.env.example`](.env.example) in `.env`. Imposta `TMDB_API_KEY` per il catalogo e `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` per l'accesso e i dati. In sviluppo puoi puntare all'indirizzo di Ciak sul NAS con la sua chiave anonima.
3. Esegui `npm run dev` e apri [http://localhost:5173](http://localhost:5173).

Vite esegue il proxy locale `/api/tmdb`. Per provare l'intero insieme di API e l'inoltro a Supabase serve il server Node dell'installazione NAS. Le chiavi private, fra cui `TMDB_API_KEY` e `ANTHROPIC_API_KEY`, restano lato server e vanno configurate senza prefisso `VITE_`.

## Comandi

| Comando | Cosa fa |
| --- | --- |
| `npm run dev` | Avvia Vite in sviluppo |
| `npm run lint` | Esegue ESLint |
| `npm run typecheck` | Controlla i tipi TypeScript |
| `npm test` | Esegue i test Vitest di logica, componenti, API e server |
| `npm run test:watch` | Riesegue i test Vitest durante lo sviluppo |
| `npm run build` | Controlla i tipi e compila il frontend |
| `npm run build:server` | Compila il bundle Node del NAS |
| `npm run preview` | Serve un'anteprima del frontend compilato |
| `npm run test:e2e` | Esegue i test Playwright in Chromium |
| `npm run test:e2e:ui` | Apre l'interfaccia di Playwright |

Per gli E2E locali, installa Chromium con `npx playwright install chromium`. I test simulano i servizi esterni e usano credenziali fittizie. La CI esegue lint, typecheck, Vitest, build del frontend ed E2E. [Guida ai test E2E](e2e/README.md) · [Workflow CI](.github/workflows/ci.yml)

## Installazione e aggiornamenti sul NAS

L'installazione usa Docker Compose e Supabase locale. La guida NAS descrive la configurazione di `.env`, l'accesso HTTPS tramite Tailscale e il ripristino dai backup. Quando una modifica entra in `main`, GitHub pubblica l'immagine Docker e il NAS la scarica automaticamente. Le migrazioni SQL si applicano dal pannello Supabase del NAS. [Guida NAS](nas/LEGGIMI.md)

## Documentazione

- [PROGETTO.md](PROGETTO.md) descrive architettura, rotte, integrazioni, schema e storia del progetto.
- [AGENTS.md](AGENTS.md) e [CLAUDE.md](CLAUDE.md) raccolgono le convenzioni di sviluppo.
- [strumenti/README.md](strumenti/README.md) descrive gli strumenti da PC per preparare i video.
