# Ciak — istruzioni per Codex

Ciak è un archivio personale di cinema con catalogo TMDB, funzioni AI di Claude e una videoteca da disco o Jellyfin. Il frontend usa React, TypeScript e Vite. In produzione, sul NAS di casa, il server Node.js serve il frontend e le API e inoltra le richieste di autenticazione e dati a Supabase locale.

Per le convenzioni specifiche della funzionalità che stai toccando, consulta [CLAUDE.md](CLAUDE.md), in particolare la sezione «Convenzioni di codice». Per l'avvio locale usa [README.md](README.md), per i mock Playwright [e2e/README.md](e2e/README.md) e per le operazioni sul NAS [nas/LEGGIMI.md](nas/LEGGIMI.md).

## Dove mettere il codice

| Percorso | Responsabilità |
| --- | --- |
| `src/App.tsx`, `src/pages/` | Rotte e composizione delle schermate |
| `src/components/` | Componenti dell'interfaccia |
| `src/lib/` | Logica pura, hook, accesso ai dati e integrazioni |
| `api/`, `server/` | Funzioni lato server e server HTTP del NAS |
| `supabase/`, `nas/` | Schema e policy SQL, Docker Compose, configurazione e backup |

- Scrivi commenti e testi dell'interfaccia in italiano. Usa i commenti per spiegare il motivo di una scelta.
- Mantieni le pagine entro 600 righe. Estrai la logica in hook o funzioni pure e l'interfaccia in componenti, come previsto da `src/lib/dimensioniPagine.test.ts`.
- Mantieni `src/lib/tmdb.ts` come facciata di riesportazione. Aggiungi le funzioni al modulo pertinente di `src/lib/tmdb/` e riesportale dalla facciata. `src/lib/tmdb.test.ts` verifica le esportazioni e il limite di 400 righe per modulo.
- Distingui `MediaType` salvato da Ciak (`movie | tv | anime | cartoon`) da `TmdbType` accettato da TMDB (`movie | tv`). Usa il tipo insieme all'ID per chiavi e deduplicazione, perché gli ID TMDB possono coincidere tra film e serie. Nelle liste TMDB paginate applica l'ordinamento lato server con `sort_by` e accoda le pagine nell'ordine ricevuto.
- Registra i fallimenti delle operazioni che possono proseguire con `logFailure(contesto)`. Nei cicli raggruppa gli errori in una segnalazione con il totale. Quando servi una copia offline della collezione, segnala la provenienza con `segnalaCopia` affinché `OfflineBanner` la mostri.

## Test e verifiche

Ogni modifica al comportamento dell'app viaggia con i test nello stesso commit. Per un bug, riproducilo con un test che fallisce e verifica che passi dopo la correzione. Quando cambia intenzionalmente il comportamento, aggiorna le aspettative dei test interessati preservando la copertura.

- Usa Vitest per logica, API e server. Usa Vitest con Testing Library per gli stati e le interazioni dei componenti. Interroga l'interfaccia per ruolo, etichetta o testo visibile.
- Usa Playwright per navigazione e flussi tra schermate. Ogni nuova schermata richiede un test E2E e `e2e/routes-coverage.spec.ts` verifica la copertura delle rotte. Riusa i mock in `e2e/support/mocks.ts`, che permettono di provare i flussi senza credenziali reali.
- Prima di chiudere una modifica applicativa, esegui le verifiche della CI. Se una verifica è bloccata, indica quale e perché. Per modifiche alla compilazione del server o al suo ingresso, verifica anche il bundle con `npm run build:server`.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

## API, configurazione e NAS

- Registra ogni nuova funzione di `api/` in `server/funzioni.ts`. `server/funzioni.test.ts` controlla la registrazione.
- Mantieni le chiavi Anthropic e TMDB lato server, senza prefisso `VITE_`. Le richieste al catalogo passano da `/api/tmdb`. Quando serve un nuovo endpoint TMDB, aggiorna l'elenco dei percorsi consentiti nel proxy.
- Leggi la configurazione pubblica del browser tramite `src/lib/configurazione.ts`. Sul NAS il server la inietta in `window.__CIAK__`. Le variabili `VITE_SUPABASE_*` valgono solo in sviluppo.
- Il service worker deve escludere `/api/`, `/auth/v1/` e `/rest/v1/` dalla cache. Se rimuovi una risorsa dalla cache, incrementa `CACHE` in `public/sw.js` per far eliminare le copie precedenti.
- Se aggiungi a `nas/docker-compose.yaml` una variabile priva di valore predefinito, aggiornane la generazione in `nas/chiavi.html`. La verifica è in `src/lib/chiaviNas.test.ts`.

## Schema ed esportazione

- Le migrazioni `supabase/schema_vN_*.sql` si applicano manualmente dal SQL Editor del NAS. Ogni nuova migrazione termina registrando `N` con `insert into public.schema_version (version) values (N) on conflict do nothing;` e aggiorna nello stesso intervento `SCHEMA_RICHIESTO` in `src/lib/schemaVersion.ts`. `SchemaBanner` segnala quando lo schema del NAS è indietro.
- Se aggiungi una tabella con dati dell'utente, includila in `TABELLE_ESPORTATE` in `src/lib/exportData.ts`. Cache, contatori e iscrizioni push restano esclusi dall'esportazione.

## Git e distribuzione

Sviluppa su un branch dedicato con prefisso `codex/` e porta le modifiche in pull request. La CI deve passare prima del merge. Gli aggiornamenti di `main` avviano la pubblicazione dell'immagine Docker, che il NAS scarica automaticamente. Esegui merge e interventi sul NAS solo su richiesta dell'utente.
