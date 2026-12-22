# Ciak — istruzioni per lavorare su questo progetto

Archivio personale di cinema: React + TypeScript, Supabase (dati e login),
TMDB (catalogo), Claude (funzioni AI). Gira **solo sul NAS** di casa
(vedi «Ciak sul NAS»): niente Vercel né Supabase nel cloud.

## Regola principale: le modifiche viaggiano coi test

**Ogni cambiamento al comportamento dell'app aggiorna i test nello stesso
commit.** Non è un passaggio facoltativo da rimandare: una modifica senza test
aggiornati è incompleta.

In pratica, quando tocchi qualcosa:

1. **Correggi un bug** → prima scrivi il test che lo riproduce (deve fallire),
   poi correggi (deve passare). Così il bug non può tornare in silenzio.
2. **Aggiungi una schermata** → aggiungi il suo test in `e2e/`. La verifica in
   `e2e/routes-coverage.spec.ts` fallisce da sola se te ne dimentichi.
3. **Cambi un testo, un pulsante o un flusso** → aggiorna i test che lo
   citano. Se un test fallisce dopo una modifica voluta, la risposta giusta è
   aggiornarlo perché descriva il nuovo comportamento — mai cancellarlo o
   indebolirlo per farlo tacere.
4. **Cambi logica pura** (calcoli, filtri, ordinamenti) → coprila con un test
   unitario in `src/lib/*.test.ts`, molto più veloce di un test E2E.
5. **Cambi un componente** (stati, tastiera, cosa compare e cosa no) → provalo
   in `src/components/*.test.tsx`. Sono secondi invece di minuti, quindi si
   possono eseguire a ogni salvataggio.

Prima di considerare finito un lavoro, esegui tutto:

```bash
npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e
```

Sono gli stessi comandi della CI: se passano qui, passano lì.

## I tre livelli di test

| | Dove | Cosa copre | Comando |
| --- | --- | --- | --- |
| Unitari (Vitest) | `src/lib/*.test.ts`, `api/*.test.ts` | Logica pura: statistiche, filtri, cache, avvisi, autorizzazioni | `npm test` |
| Componenti (Vitest + Testing Library) | `src/components/*.test.tsx` | Un componente da solo: stati, tastiera, cosa compare e cosa no | `npm test` |
| End-to-end (Playwright) | `e2e/*.spec.ts` | L'app in un browser vero: ogni schermata e ogni azione principale | `npm run test:e2e` |

**Scegliere il livello giusto è quasi tutto.** L'intera suite unitaria (compresi
i componenti) gira in circa cinque secondi; quella E2E in un quarto d'ora. Un
comportamento che si può provare senza rete e senza navigazione — un voto a
mezza stella, la trappola del focus di un modale, un avviso che deve tacere —
non merita un browser intero. Gli E2E restano per ciò che solo loro vedono:
navigare fra schermate, salvare davvero e ritrovarlo altrove.

I test dei componenti usano jsdom (`environmentMatchGlobs` in
`vitest.config.ts`, solo per i `.tsx`: la logica pura resta su `node`, che è più
veloce). `src/test/setup.ts` monta i matcher di jest-dom e smonta i componenti
fra un test e l'altro.

Si interroga il DOM **come farebbe una persona** — `getByRole`, `getByLabelText`,
il testo visibile — non per classe CSS: così il test descrive il comportamento e
sopravvive a un cambio di stile, invece di rompersi a ogni ritocco.

I test E2E sono **ermetici**: TMDB, Supabase e le immagini sono intercettati e
sostituiti con dati finti (`e2e/support/mocks.ts`). Non servono chiavi né
account, non si consumano quote API e i risultati non dipendono da cosa è
popolare oggi. Dettagli in `e2e/README.md`.

Il finto Supabase **ha memoria**: interpreta i filtri di PostgREST e applica le
scritture, quindi un test può salvare qualcosa da una schermata e ritrovarlo in
un'altra. `mockSupabase` torna `{ tables, writes }` per verificare *cosa* è
stato salvato, non solo cosa appare a schermo.

Due guardie automatiche, oltre ai test veri e propri:

- `e2e/routes-coverage.spec.ts` fallisce se una rotta di `App.tsx` non ha
  alcun test — è ciò che rende impossibile aggiungere una schermata scoperta.
- La CI esegue lint, typecheck, unitari, build e E2E su ogni pull request.

## Convenzioni di codice

- **Commenti e testi dell'interfaccia in italiano**; i commenti spiegano il
  *perché* di una scelta, non ciò che il codice già dice.
- `MediaType` (`movie | tv | anime | cartoon`) è ciò che salviamo;
  `TmdbType` (`movie | tv`) è ciò che TMDB accetta. Convertendo, restringi in
  modo esplicito: `const isTv = record.media_type === 'tv'`.
- Gli id TMDB sono unici **solo dentro un tipo**: un film e una serie possono
  condividere lo stesso numero. Per mappe e deduplicazioni usa sempre la chiave
  composta `` `${mediaType}-${id}` `` — dimenticarlo ha già causato bug veri.
- Le liste sfogliabili paginate ordinano **lato server** (`sort_by` di TMDB) e
  si limitano ad accodare le pagine. Riordinare lato client l'elenco già
  accumulato fa "saltare" i titoli già a schermo a ogni "Carica altri".
- I **sottogeneri** (`src/lib/subgenres.ts`) non esistono su TMDB: sono coppie
  «etichetta italiana → keyword TMDB» risolte in id da `resolveKeywordIds` e
  passate a `/discover` come `with_keywords`. Più keyword per lo stesso
  sottogenere stanno in OR, perché i titoli non sono etichettati in modo
  uniforme (`world war ii` e `wwii` convivono).
- Un fallimento «best effort» si passa a `logFailure(contesto)`, mai a un
  `catch {}` vuoto: finisce in console **e** nel diario su Supabase, che le
  Impostazioni mostrano. Un `catch` muto fa sparire un dato senza lasciare
  traccia — è già costato statistiche sbagliate per settimane. Se il fallimento
  si ripete in ciclo, segnalalo **una volta col totale** («47 titoli su 600»),
  non a ogni giro.
- La collezione ha una **copia locale** (`src/lib/offlineCache.ts`): `listAll`
  la salva a ogni lettura riuscita e la serve quando `navigator.onLine` è
  `false` o la rete fallisce. Si controlla `onLine` **prima** di tentare la
  rete, perché aspettare un timeout offline vuol dire fissare una pagina vuota
  per secondi. Chi serve una copia lo dichiara (`segnalaCopia`) e `OfflineBanner`
  lo scrive in cima alla pagina: dati vecchi mostrati senza avvisare rendono
  l'archivio inaffidabile, perché non si può nemmeno sospettare.
  Le due copie della **videoteca** (i file e i loro titoli) stanno invece in
  IndexedDB (`copieVideoteca.ts`): con seimila file erano cinque milioni di
  caratteri, tutto il localStorage, e la copia dei titoli non si salvava più
  (all'apertura quasi tutto «non riconosciuto»). Si portano in memoria una
  volta (`caricaCopie`, `useCopieVideoteca`) e da lì si leggono al volo; i
  titoli si salvano appena letti da Supabase, non solo a riconoscimento
  finito. La Sala mostra «Riprendi a guardare» com'era l'ultima volta
  (`copiaRiprendi.ts`, piccola, in localStorage) finché non arrivano i dati
  freschi.
- La videoteca vive sul **disco**, non più su Google Drive (tolto del tutto:
  niente collegamento, niente lettore di Drive, niente cestino). Le sorgenti:
  - la **cartella collegata** (E:\Ciak, `src/lib/cartellaLocale.ts`): con File
    System Access (Chrome, Edge sul computer) la maniglia sta in IndexedDB e
    riaprendo il browser il permesso si ridà con un clic («Riapri la
    cartella»): si dice, non si mostra un vuoto. Gli altri browser (Firefox,
    Brave…) non hanno le maniglie: lì la cartella si sceglie con
    `<input webkitdirectory>` e vale per una visita (modo «scelta»).
    `ScegliCartella` usa da sé il modo che c'è: non mostrare mai il pulsante
    solo dove esiste `showDirectoryPicker`;
  - i **film aperti a mano** (`src/lib/filmLocali.ts`), e la loro copia
    salvata in Ciak («Salva in Ciak», `filmOffline.ts`), coi sottotitoli e le
    lingue dell'audio accanto (`vicini`);
  - le **serie tenute in Ciak** (`serieInCiak.ts`, `useSerieInCiak.ts`): il
    dispositivo ricorda la cartella della serie, e a ogni lettura della
    videoteca si copiano gli episodi nuovi e si tolgono le copie dei visti
    (l'originale resta). I «visto» si rileggono anche con la cartella da
    riaprire: sul tablet il permesso si ridà solo quando servono episodi nuovi;
  - il **server di casa** (Jellyfin, `src/lib/jellyfin.ts`), id `jf-<id>`.
    Si collega **una volta per account**, non per dispositivo: indirizzo e
    token stanno anche in `user_server_casa` (`serverCasaAccount.ts`, fuori
    dal backup: è un accesso), e `RicordaServerCasa` nel Layout lo dà a ogni
    dispositivo dopo il login. Tutti usano lo stesso id di dispositivo; se
    Jellyfin rifiuta il token, si prende quello più nuovo dell'account. «Da
    questo dispositivo» lo dimentica lì (e lì non torna da solo), «ovunque»
    lo toglie da Jellyfin e dall'account.
    Anche i suoi video si salvano in Ciak (`copiaDaCasa.ts`): il file com'è
    se il browser lo legge, altrimenti un MP4 che Jellyfin converte mentre lo
    manda, nella lingua scelta. Salvato prima di aprirlo, il lettore usa la
    copia e il server non lo chiama nemmeno: col PC spento si guarda lo stesso.
  Con tutte e due, si legge **prima il server di casa** e dalla cartella si
  saltano le categorie che ha già (`categorieCoperte`, `daSaltare`: le
  cartelle di primo livello, o dentro «Ciak»): la copia di casa vince
  comunque (`unisciFonti`), e rileggere tremila file di rete teneva l'elenco
  minuti su «la aggiorno dalla cartella…». Se il server non risponde, la
  cartella si legge tutta.
  Un video del disco ha id `loc-<impronta>` dal nome e dalla dimensione del
  file: tutto ciò che è legato all'id (`user_streaming`, punto di ripresa,
  episodio dopo) lo ritrova riaprendolo, senza tabelle nuove. La colonna si
  chiama ancora `drive_file_id`, per storia.
- I numeri delle **schede della videoteca** (Tutto, Film, Serie TV…)
  contano i titoli, non i file (`titoliPerScheda`): una serie è una, un film
  in più file anche; i file stanno nel suggerimento.
- L'**elenco della videoteca** (`StreamingPage`) di partenza è una parete di
  locandine (`GrigliaVideoteca`, «▦ Locandine | ▤ Generi | ≡ Righe», ricordata): le
  locandine sono le custodie della Cineteca (`custodieDaVideoteca`,
  `vocePerGriglia` per barra, nota e qualità), un film parte, una serie
  riconosciuta apre la sua scheda alla stagione e all'episodio da cui
  continuare (`schedaDellaSerie`: lì gli episodi della videoteca hanno «▶»,
  `fileDellEpisodio` in `SeasonsSection`; la finestra era un elenco di nomi
  di file), e una saga o una serie non riconosciuta si apre nella sua
  finestra. Sopra, sulla parete intera (non
  cercando o filtrando), la **vetrina** (`VetrinaVideoteca`), come la prima
  pagina di una piattaforma: un **carosello** (`CaroselloVetrina`,
  `primiPiani` in `vetrina.ts`: fino a cinque titoli, per primo ciò che stavi
  guardando, poi a turno un arrivo e un consiglio) con la scena, il logo, voto
  e durata, la trama, «▶» e «ⓘ Dettagli»; gira da solo ogni `PAUSA_MS`, si
  ferma sotto il mouse o col fuoco dentro, e con meno animazioni non gira
  (si usano i pallini). Lo sfondo c'è per ogni titolo, il contenuto solo per
  quello mostrato: i pulsanti di un titolo nascosto non si devono trovare.
  Sotto, le file «Continua a guardare», «Aggiunti di recente» (gli espositori
  di `arredoPer`) e «Il commesso consiglia» (`consiglia`), con **schede
  orizzontali** (`SchedaScena`): la scena del film col logo sopra, «Nuovo» o
  «Episodio nuovo» (`etichettaNovita`, due settimane, solo fra gli arrivi) e
  la riga «★ 8,2 · 1986 · Film» (`rigaScena`). Le file hanno tutti i loro
  titoli, anche quelli del carosello. Scena, logo e voto di una scheda vengono
  dal catalogo con una richiesta a titolo (`getRetroCustodia`, che chiede
  anche le immagini): si ricordano sul dispositivo (`sceneTitoli.ts`,
  `useSceneTitoli`, `ciak:scene-titoli:v1`, ricostruibile, un mese), se no
  ogni apertura ne farebbe una trentina; finché la scena non c'è, la scheda
  mostra la locandina sulla sua immagine sfocata, mai una sagoma. Il **logo**
  di un titolo (`scegliLogo`: l'italiano, poi l'inglese, poi senza lingua, mai
  uno stemma quasi quadrato; `LogoTitolo`) sostituisce il titolo scritto nel
  carosello, sulle schede e nella testata della scheda: è un'immagine che si
  chiama come il titolo (`alt`), quindi lettori di schermo e test lo trovano
  per nome, e se non c'è o non arriva resta il titolo scritto. Le file scorrono
  con le frecce ai lati, senza barra (`FilaScorrevole`; senza mouse col
  dito). La terza forma dell'elenco, «▤ Generi» (`FilePerGenere`,
  `filePerGenere`), è la videoteca a file per genere: una fila per genere
  dalla più piena, un titolo in ognuno dei suoi generi, i generi con meno di
  tre titoli in «Altro»; una fila mostra le prime 24 e «Vedi tutti» sceglie
  il genere nel filtro, che riporta alla parete (con un genere scelto le
  file non hanno senso). Da «Continua a guardare» un titolo si toglie col ✕ (`togli`,
  `senzaTolti` in `continuaAGuardare.ts`; vale anche per l'espositore della
  Cineteca e per i film a metà nel «Riprendi a guardare» della Sala,
  `filmAMeta`, e riprenderlo lo rimette in fila). È una scelta
  dell'**account** (`useTolti`, `user_continua_tolti`, schema v26): tolto dal
  PC, sul telefono restava. `ciak:continua-tolti` ne tiene la copia per averla
  subito e senza rete; all'apertura si mettono insieme le due (`unisciTolti`)
  e ciò che sapeva solo il dispositivo va all'account (`daMandare`). Chi usa i
  tolti passa da `useTolti`, mai dal localStorage direttamente e un film si segna visto col ✓
  (`segnaFilmVisto`). La testata
  (`AzioniVideoteca`) ha le viste, «Aggiorna», la «Salute» col numero di ciò
  che si sa senza leggere i file, e le azioni rare nel menu «⋯ Altro»
  (`MenuAltro`, che tiene montato il contenuto: il selettore di «Apri un
  film» deve sopravvivere alla tendina chiusa). Nelle righe anno, durata,
  genere e il bollino di qualità (`qualitaVideo.ts`, dal nome del file);
  formato, peso e nome del file nel suggerimento (`title`). Un titolo «da
  sistemare» dice accanto cosa non va (`problemaFilm`, `problemaSerie`:
  non riconosciuto, senza copertina, file senza numero): il filtro li
  metteva insieme senza dire perché. I titoli riconosciuti (`user_streaming`)
  si leggono **subito**, in parallelo alla cartella (`primaLettura` in
  `useElencoVideoteca`), e finché non arrivano (`archivioPronto`) niente
  «non riconosciuto» né conteggi: con una cartella di rete di tremila file
  si leggevano dopo averla riletta tutta, e intanto la Salute contava
  tremila problemi. Fra i «da sistemare» «🔎 Riprova a riconoscerli»
  (`RiprovaRiconoscimento`, `riprovaRiconoscimento`, `dimenticaTentativi`)
  ricerca in un colpo i file rimasti senza titolo: ogni file si prova una
  volta sola per versione, e un catalogo che non rispondeva li lasciava lì
  per sempre. Un titolo che TMDB non ha più (404: cancellato o unito a un
  altro, `ErroreTmdb`, `titoloSparito`) non è un guasto: i file abbinati si
  staccano e si riconoscono di nuovo nello stesso giro; prima la verifica
  del titolo lo richiedeva per ogni episodio, a ogni apertura (356 errori
  per una serie). Negli E2E le
  righe si trovano per nome del file con `getByTitle`, e i test dell'elenco
  a righe lo scelgono in apertura (`ciak:videoteca-forma`).
- La **sezione YouTube** (`youtube.ts`): i video scaricati da chi usa Ciak
  in una cartella «YouTube» dentro quella collegata. Ciak non si collega a
  YouTube: legge solo i file. Non sono titoli di TMDB, quindi non si cercano
  (`riconosciNuovi` li salta: un titolo generico finiva abbinato a un film a
  caso), non sono «da riconoscere» né «senza italiano» in Salute, né «da
  sistemare» nell'elenco, non hanno ✎, e corti non sono scartati come promo
  (`senzaExtra`). Mai episodi (`componiVideoteca` li tiene sciolti). Il titolo
  è il nome del file senza il codice di yt-dlp (`titoloYoutube`), la
  copertina la miniatura accanto (`miniaturaDi`, `miniatureAccanto`,
  `useMiniatureYoutube`: indirizzi `blob:` in `elenco.miniature`) o, dal
  server di casa (una libreria «Home video» sulla cartella Youtube),
  l'immagine che Jellyfin ha (`copertineJellyfin`: si chiede in una volta chi
  ce l'ha, niente 404 per chi no). Un video di un gioco (il titolo dice
  «Gameplay», «Walkthrough»…: `giocoDaTitolo` in `giochi.ts`) prende la
  copertina del gioco, che vince sulle altre: `api/copertina-gioco.ts` la
  chiede a SteamGridDB con la chiave del NAS (`STEAMGRIDDB_API_KEY`,
  facoltativa: senza, il server dice 503 e il browser smette di chiedere),
  prova le varianti del nome (senza «Remake», il numero in cifre romane) e
  sceglie il gioco solo se il nome torna (`sceltaGioco`: uguale, o contenuto
  in quello del gioco; mai un gioco col nome *dentro* quello cercato,
  «Death Stranding» per il 2; fra omonimi, dopo un «Remake», il più
  recente). I nomi dei file di yt-dlp su Windows hanno «｜» e «：» larghi: si
  normalizzano (NFKC) prima di leggerli. Fra le copertine del gioco, prima le
  grandi (600×900 e più, `sceltaCopertina`: le piccole, più votate, si
  sgranavano). `copertineGiochi.ts` le ricorda sul dispositivo
  (`ciak:copertine-giochi:v<VERSIONE_SCELTA>`, ricostruibile): chi cambia le
  regole di `giochi.ts` alza `VERSIONE_SCELTA`, o il browser continua a
  mostrare per due mesi le copertine scelte con le regole di prima. E nella
  Cineteca gli scaffali sono le sottocartelle, canali o playlist
  (`Custodia.canale`, `canaleYoutube`), al posto del genere. I video di una
  stessa sottocartella stanno **insieme, come episodi** (`raggruppaYoutube`
  in `saghe.ts`: un `GruppoSaga` con `saga.youtube`, chiave
  `youtube-<cartella>`, in ordine di nome, che yt-dlp numera «001 - …»):
  nell'elenco una riga che si apre («YouTube · 115 video», «▶ Guarda di
  fila» dal video a cui si era arrivati), nella Cineteca un cofanetto con la
  miniatura del primo video, e ogni video porta la coda della sua cartella
  (`codaDiDischi`, anche dalla vetrina e dal «Riprendi a guardare» della Sala,
  `VideoYoutube.coda`): finito, parte il prossimo. Erano 115 righe sciolte.
  Un video solo nella sua cartella, o direttamente in YouTube, resta a sé; la
  scheda conta una cartella come un titolo. Un video di
  YouTube lasciato a metà sta anche nel «Riprendi a guardare» della Sala
  (`filmAMeta` con gli id della sezione, da `useYoutubeDellaVideoteca`: la
  copia dell'ultima lettura), senza scheda: la copertina lo fa ripartire.
- Più **file dello stesso film** (le parti di Memories, due copie) nell'elenco
  dicono cosa li distingue (`distinguiFile`, `partiFilm.ts`); le parti
  numerate non sono doppioni nella Salute (`sonoParti`), e sono **un film
  solo**: `componiVideoteca` le mette insieme come una saga (`GruppoSaga` con
  `saga.parti`, chiave `parti-movie-<id>`), in ordine di parte. Nell'elenco è
  una riga che si apre («Film in 3 parti»), nella Cineteca una custodia sola
  (`Custodia.parti`: un cofanetto con un disco per parte, `Disco.parte`, che
  si chiama film, ha la trama sul retro e la durata divisa fra i dischi). In
  una saga vera le parti restano dischi della saga. Due copie restano due. Jellyfin tiene come
  «versioni» dello stesso film i file di una cartella che si chiamano come lei
  seguiti da « - qualcosa», e nell'elenco ne dà uno solo: Ciak chiede
  `MediaSourceCount` e, per chi ne ha più d'una, le versioni
  (`espandiVersioni`), un video per ognuna; il lettore apre la sorgente con
  quell'id, non la prima. Anche nella cartella collegata vale la stessa
  regola: «Memories (1995)/Memories (1995) - 01 - Magnetic Rose.mkv» è il
  film in parti, non l'episodio 1 di un anime (`parteDelFilm` in
  `sottotitoli.ts`; ci vuole l'anno nella cartella).
- Chi cambia **come si leggono i nomi dei file** (`sottotitoli.ts`:
  `filmDaCercare`, `stagioneDaCartella`; `videoteca.ts`: le chiavi delle
  serie) alza anche `VERSIONE_RICONOSCIMENTO` (`riconoscimento.ts`): è ciò che
  fa riprovare, una volta, i file rimasti senza titolo. Senza, la regola nuova
  vale solo per i file nuovi, e sembra non funzionare.
  `riconoscimentoVersione.test.ts` fallisce se le letture di un campione di
  nomi veri cambiano e la versione no.
- Il **negozio** (`NegozioPage`, oggi `/streaming/cineteca`) è la stessa videoteca
  come un videonoleggio in cui si cammina: una corsia per scheda (Film, Serie
  TV, Anime…), e dentro gli scaffali per genere, anno, lettera, regista o
  attore; i film di una saga stanno in un cofanetto, con un disco per film.
  Si sceglie una scheda sola e si cerca per titolo o per nome; la custodia
  arriva in mano dal suo posto sullo scaffale e ci torna in volo
  (`useVoloScaffale`, `postoSulloScaffale.ts`: la copertina porta
  `data-custodia-id`, si sceglie quella visibile più al centro, e intanto
  resta nascosta; `.custodia-dallo-scaffale` / `.custodia-sullo-scaffale` con
  le misure in `--dx --dy --s`; tornando, il velo del `Modal` si alza
  (`velo`) perché la si veda posare; se il posto non si vede, `.custodia-presa`
  e `.custodia-riposta` come prima) ed è un Blu-ray tenuto
  in mano, non il contenuto di una finestra: riempie lo schermo
  (`misureCustodia`, `Modal` con `nudo`: niente riquadro né testata, restano
  Esc, il focus e il clic fuori), con sotto solo il suggerimento e due
  pulsanti. Si apre (135 × 171): a sinistra la vaschetta coi dischi, a destra
  il libretto con le informazioni e il sottogenere (`CustodiaAperta`), e il
  disco fa partire il lettore. Sul telefono in verticale si apre verso l'alto.
  Le facce sono disegnate a una larghezza di riferimento e ingrandite con
  `zoom`, che rifà l'impaginazione e lascia il testo nitido. In mano la
  locandina si vede intera (`CopertinaCustodia` con `grande`: contenuta, con
  la stessa sfocata ai lati): la custodia è più larga di una locandina, e
  riempita ne tagliava il titolo. Aperta, la si può anche solo richiudere
  («▭ Chiudi la custodia»). La vaschetta
  (`VaschettaDischi`) è plastica stampata: un incavo per disco col perno e le
  tacche per le dita, il disco serigrafato (locandina, titolo, riflesso) e,
  con più dischi, il nome sotto. Quante colonne e quanto grandi lo decide
  `disposizioneDischi`, perché ci stiano tutti senza scorrere (solo oltre una
  dozzina c'è una misura minima, e allora si scorre col centraggio «safe»,
  che non taglia la prima fila in alto). È disegnata due volte, uguale: `inerte`
  sulla faccia interna del coperchio (i dischi ci sono già mentre si apre), e
  coi pulsanti in un pannello piatto sopra il coperchio aperto, non
  sulla sua faccia girata in 3D: lì il browser sbagliava il bersaglio del clic
  (per questo il coperchio si apre di 180° esatti: i due devono combaciare).
  Le scritte della vaschetta sono decorazione e le scrive il CSS
  (`data-scritta`, `content: attr()`): nel DOM, doppie, farebbero trovare
  quattro «Alien» a chi ne cerca uno. «Gira la custodia» da aperta prima
  chiude il coperchio e solo dopo la gira (`gira`, `CHIUSURA`): insieme, a
  metà giro le facce si accavallavano; «Rimetti sullo scaffale» (ed Esc) prima la richiude e
  poi la fa tornare indietro (`.custodia-riposta`), senza farla sparire di
  colpo. In un cofanetto il primo clic su un disco lo **sceglie**: accanto
  (`DiscoScelto`) e sul retro ci sono trama, slogan, crediti e trailer di quel
  film (`useRetroDi` con `Disco.chiave`), e il secondo clic lo guarda. Lo
  stesso per una serie con più stagioni, un disco per stagione: scelto, il
  libretto mostra la stagione, da dove si riprende e gli episodi coi titoli,
  il prossimo segnato e senza trame (`StagioneScelta`, `useEpisodiStagione`). La si
  può girare, e sul retro, come su un Blu-ray, ci
  sono trama, slogan, un fotogramma, durata e crediti (`RetroCustodia`,
  `useRetroCustodia`: chiesti a TMDB con `getRetroCustodia` solo quando la si
  gira, una richiesta leggera; di un cofanetto, i suoi dischi). Sulla
  copertina sullo scaffale niente fascia «Serie» (lo dice la corsia): solo un
  cartellino appeso al bordo del ripiano, sotto la custodia, con le
  stagioni o i film del cofanetto e la ✓ se è visto: sulla copertina un
  bollino ne copriva mezza. È 3D **col CSS** (`Negozio3D.tsx`),
  non con un canvas né una libreria: le custodie restano pulsanti veri, che
  si cliccano, si raggiungono con Tab e i test trovano per nome. Le custodie
  stanno in `negozioCustodie.ts`; corsie, scaffali (`riempiModuli`: gli
  scaffali piccoli dividono un modulo, ognuno col suo cartellino; un reparto
  lungo comincia su un modulo nuovo e, se ci sta in un lato, non si spezza
  fra i due lati della corsia: il resto del lato lo prendono i reparti
  piccoli dopo, o resta vuoto. Il Dramma era in tre posti), pianta e
  camminata in `negozio.ts`, tutto logica pura. Come ci si muove (tasti con
  inerzia, sguardo col mouse a puntatore catturato e mirino al centro,
  trascinamento dove non si cattura) sta in `useCamminata.ts`, con la posa in
  una ref scritta nello stile a ogni fotogramma, senza passare da React. Lo
  sguardo chiede i movimenti grezzi (`unadjustedMovement`, se no la cattura
  normale) e scarta gli scatti che il mouse non ha fatto
  (`movimentoCredibile` in `sguardoMouse.ts`): su un PC col 4K, Chrome su
  Windows ne mandava di centinaia di pixel e la sala girava a caso. La
  sensibilità è una scelta del dispositivo (Impostazioni →
  `SguardoImpostazioni`, `ciak:sensibilita-mouse`). Ogni
  piano ha `will-change: transform`, e gli scaffali sono disegnati al doppio e
  rimpiccioliti: senza il primo il browser li ridisegna a ogni passo (dieci
  volte tanto, misurato), senza il secondo da vicino sfocano. Si punta a due
  pixel veri per punto su ogni schermo (`nitidezzaPer`: 2 a densità 1, 1 da
  2 in su, in mezzo il giusto): il «doppio sotto i 2» dava a un 4K con
  Windows al 150% nove volte l'area, la memoria grafica finiva e le custodie
  lampeggiavano. I moduli che da dove si è non si vedono (alle spalle oltre
  `SEMPRE_VICINO`, dietro una gondola stando in una corsia, oltre `LONTANO`,
  o di schiena: `moduliInVista.ts`) diventano trasparenti a ogni fotogramma
  in `useCamminata` (`data-modulo`, `opacity: 0`, non `visibility`: restano
  pulsanti raggiungibili con Tab e che i test trovano per nome). Lo stesso
  vale per gli arredi (espositori, quadri, tappeto, insegna, pianta, cartelli
  delle corsie, la sala cinema): dichiarano centro e raggio con `arredo3D`
  (`data-in-vista`) e `arredoInVista` li spegne alle spalle o lontano; un
  arredo nuovo lo dichiara anche lui. Il browser tiene in memoria grafica
  ogni piano acceso **per intero**, anche la parte fuori vista, e a una
  misura che non dipende dallo schermo: per questo pavimento e soffitto sono
  disegnati a un quarto e ingranditi (`pianoLieve`, `RIDUZIONE`), le pareti a
  metà (a un quarto la fascia sfocava), e i disegni del loro sfondo si
  misurano nella misura ridotta. Le gondole no: ingrandite, Chrome sbagliava
  l'ordine dei piani accanto ai moduli. Su un tablet, senza tutto questo,
  pezzi di scaffale restavano vuoti o mezzi disegnati (riprodotto con
  `--force-gpu-mem-available-mb` e misurato col dump `memory-infra`, le
  tessere di `cc/tile_manager`). Per lo stesso motivo una custodia puntata o
  sotto il mouse si alza senza `transition`: un'animazione la portava su un
  livello suo e ritorno, e lo scaffale, ridisegnato da capo, restava vuoto
  per un fotogramma (un lampo a ogni copertina). Regista e
  attori vengono dalla cache delle Statistiche (`titleFactsCache`,
  `usePersoneTitoli`). L'elenco è quello di `useElencoVideoteca`: un video
  nuovo non va aggiunto in due posti. L'**arredamento** viene dai gusti di
  chi lo possiede, mai inventato: preferiti e voti dell'archivio, profilo
  cinefilo e nickname (`negozioArredo.ts`) decidono l'espositore dei
  consigliati, i quadri e l'insegna; dove stanno lo decide `arredaSala`, che
  aggiunge anche gli ostacoli da non attraversare. Dal profilo cinefilo
  viene anche il tappeto all'ingresso (`Tema` in `negozioArredo.ts`: a chi
  vive di brividi il sigillo). Niente oggetti sparsi per la sala: le emoji su
  gondole, pavimenti e soffitto erano centinaia di piani, la sala scattava e
  sembrava piena di soprammobili. Ogni piano in più costa a ogni passo:
  meglio un piano con un motivo ripetuto (le file di poltrone) che tanti
  piccoli. Fra titoli amati
  allo stesso modo l'espositore cambia ogni giorno. Un cofanetto senza
  un'immagine sua mostra il mosaico dei suoi film (`CopertinaCustodia`;
  il nome della raccolta solo in mano, su una riga: sullo scaffale un nome
  lungo copriva tutta la copertina), o,
  se è una raccolta della cartella e tutti i suoi film sono dello stesso
  studio su TMDB, il logo dello studio (`loghiCofanetto`: quelli che il nome
  della cartella nomina). Per genere un titolo sta sotto il primo genere che
  non hanno quasi tutti nella sua corsia (fra i cartoni l'animazione non
  divide niente); dove l'animazione non ce l'hanno tutti (i film, le serie)
  un titolo animato sta in «Animazione», qualunque sia l'ordine di TMDB; «Da riconoscere» (mai trovato su TMDB) è diverso da «Senza
  genere» (trovato, ma TMDB non gliene dà). Niente lettere sugli scaffali:
  né accanto al nome del reparto («Azione A–T») né fra i titoli (le guide
  A, B, C), tolte perché erano disordine; all'ingresso gli «Ultimi
  arrivi» (dal campo `aggiunto`, e solo dopo il primo giorno della
  videoteca: una cartella copiata in blocco non ha niente di nuovo) e la
  pianta del negozio (`TabelloneNegozio`), le cui voci portano al reparto.
  I **sottogeneri** del negozio (scaffali «Horror: Slasher») vengono dalle
  parole chiave di TMDB (`fetchTitleFacts` le chiede con `keywords`) lette
  con le coppie di `subgenres.ts`, dentro il genere principale
  (`sottogeneri.ts`); quello scelto a mano nella custodia aperta sta in
  `user_sottogeneri` (`sottogeneriSalvati.ts`) e vince. Per l'utente si
  chiama **Cineteca** (`/streaming/cineteca`): dietro la parete di fondo c'è la **sala cinema**
  (`salaCinema.ts`: pianta, porta, poltrone, posto; `SalaCinema.tsx`), dove
  si entra a piedi dalla porta. Il disco preso da una custodia non apre
  subito il lettore: segue il copione (`COPIONE`, `useProiezione`: ci si gira
  verso la porta della sala con un passo mentre scende il buio, così il
  viaggio non comincia con uno stacco; poi dalla porta si cammina al proprio
  posto con le luci che si abbassano, il disco va
  nel lettore DVD sotto lo schermo, tende, conto alla rovescia, schermo che si
  allarga), poi il lettore vero, già a schermo intero: lo schermo intero si
  chiede entrando in sala, al buio (`inSala`): ancora entro i cinque secondi
  dal clic in cui il browser lo concede, e senza che la pagina cambi misura
  mentre ci si gira (chiesto al clic, tutta la sala si ridisegnava a metà del
  movimento). Il buio parte dal velo della custodia (75%), non da zero, e la
  luce in sala torna con un attimo di ritardo, perché il primo fotogramma in
  sala è il più pesante; i viaggi contano il tempo con `orologioViaggio`, che
  rallenta su un fotogramma lento invece di saltare avanti. Il disco gira in
  un involucro suo: la rotazione sul pulsante si mangiava il sollevamento.
  La sala si **accende una volta sola**: finché elenco, catalogo (generi e
  saghe), arredo e le locandine dell'ingresso non sono pronti
  (`prontezzaCineteca.ts`, `usePrecaricaImmagini`) si vede l'ingresso
  (`IngressoCineteca`) coi passi che mancano, al più per `ATTESA_MASSIMA`;
  prima la sala si montava a pezzi, con le custodie che cambiavano scaffale.
  `Negozio3D` è memorizzato (le sue funzioni vanno passate stabili): la pagina
  si aggiorna spesso, e ridisegnare centinaia di custodie la faceva scattare.
  Le animazioni CSS del lettore DVD (`index.css`) durano
  quanto la sua fase nel copione. Chi ha chiesto meno animazioni va dritto al
  film. Come ci si entra e ci si torna sta in `viaggioCineteca.ts`: la
  videoteca ha due viste, «☰ Elenco | 🎞️ Cineteca» (`VistaVideoteca`), e si
  riapre quella dell'ultima volta (localStorage: è una scelta). Prendendo il
  disco si annota dove si era e cosa si cercava (sessionStorage); il lettore
  allora dice «← Torna alla cineteca» (`TornaAllaVideoteca`) e ci si ritrova
  davanti a quello scaffale, una volta sola: l'elenco, mostrandosi, dimentica
  il ritorno. All'ingresso il primo espositore è «Continua a guardare»
  (`Custodia.inCorso`: un film a metà, il cofanetto che lo contiene, una serie
  cominciata e non finita, dall'ultima vista); gli espositori prendono le
  teste delle gondole in ordine di importanza (`arredaSala`), e uno vuoto non
  prende posto. Un titolo a metà sta quindi in due posti: negli E2E le
  custodie si cercano dentro i reparti (`scaffali(page)`). Dalla scheda di un
  titolo «🎞️ Prendilo dalla cineteca» (`GuardaOra`) apre
  `/streaming/cineteca?prendi=movie-348`: `usePrendiDallaCineteca` aspetta
  l'elenco intero (prima, «non c'è» sarebbe «non ancora»), toglie scheda e
  ricerca se lo nascondono, porta davanti al modulo (`moduloCon`) e mette la
  custodia in mano. Una custodia in mano dice in che reparto sta
  («📍 Sullo scaffale: Azione», `postoDi`): porta davanti al suo modulo e la
  indica alzata e cerchiata per qualche secondo (`indicaSulloScaffale`,
  `data-indicata`, senza animazione come la mirata); presa da un espositore
  non si sapeva dove ritrovarla. «🗺️ Pianta» apre la sala vista dall'alto
  (`PiantaDallAlto`, HTML posizionato) con dove si è: sulla mappa solo un
  numero per modulo, accanto l'indice dei reparti per corsia coi numeri dei
  moduli (i nomi scritti sulla mappa, con una videoteca vera, finivano uno
  sopra l'altro); reparti e numeri sono pulsanti. Dove si è viene
  letto con una destinazione che lascia dove si è (la posa vive in una ref).
  Una custodia sa la sua saga di TMDB (`Custodia.saga`, anche un film solo,
  da `info.saghe`): aprendola, `useFilmMancantiSaga` chiede la saga e i film
  già usciti che nella videoteca mancano sono dischi vuoti nel cofanetto, al
  loro posto d'uscita (`order` del flex), e un «+ Da vedere» che li salva
  nell'archivio (`to_watch`); quelli visti o già in lista lo dicono. Il
  **commesso** («🧑‍💼», `CommessoNegozio`, `commesso.ts`) risponde a
  «stasera cosa guardo?» senza AI, fra ciò che è sugli scaffali e non è
  visto, né qui né nell'archivio (`chiaviViste`: un film visto prima della
  videoteca lo consigliava; ciò che hai cominciato qui resta): sta nel tempo che si ha (`Custodia.durata`, dai fatti del titolo in
  cache), nella voglia (generi di TMDB per umore), prima ciò che si è
  cominciato e poi i gusti dell'archivio (`pesiGeneri`), e dice perché;
  «Portamela» porta allo scaffale con la custodia in mano. Con «🍿 Maratona»
  propone più episodi di fila (`Custodia.rimasti`) o più film di un cofanetto
  (`Custodia.durate`) che stanno nel tempo (`maratonaDi`), almeno due. Il
  retro della custodia ha anche il trailer (`getRetroCustodia` chiede i video
  nella stessa richiesta; `scegliTrailer` in `tmdb/raw.ts` è la scelta della
  scheda del titolo), che si guarda lì, al posto del fotogramma: chiesto dal
  libretto (il disco scelto di un cofanetto), la custodia si richiude e si gira. La testata della
  Cineteca sta su una riga a 1280 pixel (lo controlla un E2E): un pulsante
  nuovo ci entra solo come icona sotto i 1536. In testa c'è «🏠» per tornare
  alla Sala: la Cineteca copre il menu. Sul telefono la testata è una riga
  (🏠, ricerca, 🗺️, 🧑‍💼, «Filtri»): scaffali per, scheda, «Vai al reparto» e
  le viste stanno nell'involucro di «Filtri» (`strumenti`, `sm:contents` da
  sm in su); erano quattro righe, un terzo dello schermo.
- Per l'utente è sempre la **Videoteca** (barra in alto, menu, barra in
  basso, sopratitoli delle pagine `/streaming/…`): «Streaming» resta solo nei
  nomi del codice. Nella Sala «Riprendi a guardare» è la prima fila.
- La **barra in alto** (`Navbar`) ha poche voci: Sala, Cerca, «🎬 Videoteca»
  (una voce sola: dentro si sceglie Elenco o Cineteca; un `Link` con
  `aria-current` suo, perché un `NavLink` si accenderebbe anche negli
  strumenti), tre tendine (`MenuATendina`: «Le mie liste ▾», «Scopri ▾» con
  In arrivo, Da recuperare, Saghe e Premi, «🧰 Strumenti ▾» con Salute,
  Valigia, Cerca nei dialoghi e Il tuo anno in videoteca) e Statistiche; la
  Guida è il ❓ accanto alle Impostazioni. Il menu del telefono ha gli stessi
  gruppi. Col mouse la tendina si apre passandoci sopra, e il clic che segue
  non deve richiuderla (`puntatore`). Una pagina di servizio nuova della
  videoteca va in `strumenti` di `Navbar.tsx`. Sul computer (da xl) le voci
  stanno in una **capsula** centrata (`CAPSULA_BARRA`, `classeVoceBarra`,
  `classeIconaBarra` in `voceBarra.ts`: le usano sia `Navbar` sia
  `MenuATendina`, e una voce nuova prende lo stile da lì): bordo sottile,
  fondo scuro sfocato, e la pagina aperta è una pillola piena del colore del
  proiettore col testo scuro (come `btn-primary`: cambia col tema e resta
  leggibile). La barra è una griglia a tre colonne (`1fr auto 1fr`): marchio,
  capsula, e a destra una capsula più piccola con le icone tonde; così la
  capsula sta al centro dello schermo, e a 1280 pixel le colonne ai lati si
  allargano quanto serve invece di mandarla a capo. Di un'icona (un'emoji non
  prende il colore del testo) la pagina aperta si dice con un anello. La
  tendina si stacca dalla capsula con un padding dell'involucro, non con un
  margine: sopra un margine il mouse sarebbe «fuori» e si chiuderebbe mentre
  la si raggiunge. Tutte le classi nuove sono `xl:`: sotto, il menu compatto,
  la barra in basso e la barra del profilo bambini (che sul telefono è
  l'unico menu) restano come sono.
- **Tolto, per alleggerire** (non rimetterlo per inerzia): la pagina AI
  (Stasera, Canzone, Foto: `/ai`, `api/tonight`, `api/song-films`,
  `api/identify`), «Scegli per me» e il riquadro «Stasera» nella Sala, le
  «Preferenze AI» segnaposto delle Impostazioni, i doppioni delle
  Statistiche nel Profilo (che tiene identità cinefila e titoli più votati)
  e i vecchi indirizzi di reindirizzamento (`/anime`, `/cartoons`, `/drive`,
  `/stasera`, `/recommendations`, `/lists/watched`, `/streaming/negozio`).
  L'AI resta solo dove sta dentro un'altra funzione: «Nelle puntate
  precedenti» e l'ordine di trama delle saghe. Le griglie di locandine
  (`MediaGrid`) sul telefono sono a tre colonne.
- La **salute della videoteca** (`/streaming/salute`, `SalutePage`, dal
  «🩺 Salute» dell'elenco) dice cosa non va nei file e cosa fare, invece di
  scoprirlo un film alla volta: file rotti (della cartella si leggono i primi
  `BYTE_INTESTAZIONE` byte, e soli zeri vuol dire scaricato a metà; del server
  di casa, nessuna traccia video in `Items?Fields=MediaStreams`: `esaminaCartella`,
  `esaminaCasa`, `esameFile.ts`), formati che il browser non apre
  (`soloRiproducibili().fuori`), titoli da riconoscere (col «Riconosci»
  dell'elenco), doppioni dello stesso film o episodio (chiave composta),
  video senza sottotitoli italiani (accanto con le regole del lettore,
  dentro il file per Jellyfin, o salvati in Ciak: «non si sa» non conta),
  episodi mancanti (i promo delle release non sono titoli: sotto i 5 MB,
  sotto un minuto o col nome di un sito, «RARBG.com.mp4», `senzaExtra`; dal
  server di casa, che il peso non lo dice, conta la durata) e **spazio da liberare** (`fareSpazio.ts`: ciò che si è
  finito da più di 3/6/12/24 mesi, mai i preferiti, i voti da 4 in su, i «da
  rivedere», ciò che è a metà; una serie solo finita, e intera; dal più
  pesante, cancellabile uno per uno con la conferma) e le **righe di file
  spariti** (`righeOrfane.ts`, `useRigheOrfane`, `RigheDimenticabili`): le
  righe di `user_streaming` di file spostati, rinominati, cancellati o del
  Drive di una volta, che la videoteca scaricava a ogni apertura (a dicembre
  12.207 righe per 6.750 file). Si giudica solo una fonte letta per intero in
  quest'ultima lettura (`useElencoVideoteca().lettura`: il server di casa che
  ha risposto, la cartella senza categorie saltate), e restano sempre i
  visti, i punti di ripresa, i titoli scelti a mano e i video salvati in
  Ciak; si dimenticano tutte insieme, con la conferma (`dimenticaRighe`). In cima un riepilogo
  (`RiepilogoSalute`) con un riquadro per controllo, che scorre alla sezione
  (l'àncora sola no: `ScrollManager` riporta in cima); il colore dice il peso
  (`Tono`: rotto in rosso, spazio in azzurro). Le regole sono pure in
  `saluteVideoteca.ts`. Gli
  **episodi mancanti** contano solo quelli già andati in onda
  (`tmdb/stagioni.ts`: fino a `last_episode_to_air`; TMDB elenca anche gli
  annunciati, e la videoteca li dava per mancanti prima che esistessero):
  `useStagioniSerie` li chiede per tutte le serie (tre alla volta, una
  richiesta leggera, cache `ciak:stagioni-tmdb:v2` di una settimana) e
  `buchiDelleSerie` li porta anche nella custodia aperta della Cineteca. Il
  cron quotidiano delle uscite (`api/check-releases.ts`) avvisa anche degli
  **episodi nuovi**: per ogni serie riconosciuta della videoteca
  (`user_streaming`) chiede a TMDB l'ultimo episodio andato in onda, e se è
  uscito ieri e nella videoteca non c'è manda la notifica
  (`episodiDaAvvisare`). Solo ieri: il cron gira una volta al giorno, così
  ogni episodio si avvisa una volta senza tabelle per ricordarlo. Fra i
  doppioni la versione migliore va in cima (`pesoQualita`).
- Il **lettore** ha anche:
  - la **modalità notte** (🌙, `modalitaNotte.ts`, `useModalitaNotte`): un
    compressore Web Audio sull'elemento che suona (il video o l'`<audio>`
    della lingua scelta), ricordato in `ciak:modalita-notte`. Solo dove il
    suono si può elaborare (`sorgenteElaborabile`: un blob, la stessa
    origine, l'HLS di Jellyfin). Il file diretto dal server di casa viene da
    un'altra origine, e passato al compressore così sarebbe muto: con la
    modalità accesa il lettore lo chiede col CORS (`crossOrigin`, un `<video>`
    nuovo che riparte da dove si era); se Jellyfin non lo concede il file non
    parte, e si passa alla conversione come per un formato illeggibile. Un
    elemento si collega al Web Audio una volta sola nella vita, e solo a
    contesto acceso (un contesto sospeso fa tacere il film);
  - le **anteprime sulla barra del tempo** (`anteprime.ts`,
    `AnteprimaBarra`): dal server di casa le miniature «trickplay» che
    Jellyfin prepara (`InfoJellyfin.anteprime`, arrivano col singolo
    elemento), dal disco un secondo `<video>` piccolo e muto sullo stesso
    file, montato al primo passaggio. Dal server di casa senza miniature
    niente: un secondo flusso sarebbe una seconda conversione;
  - i **capitoli** del file (`capitoli.ts`, `InfoJellyfin.capitoli`): tacche
    cliccabili appena sopra la barra (sopra la barra stessa ruberebbero il
    trascinamento) e il nome nell'anteprima. Quelli che Jellyfin inventa ogni
    cinque minuti («Chapter 1»…) non contano, né quelli che portano solo
    l'ora d'inizio («00:05:12.000», MakeMKV): erano stanghette senza senso.
    Quelli di YouTube ci sono se yt-dlp li ha messi nel file
    (`--embed-chapters`);
  - la **partenza da un secondo preciso**: `state.da` nella navigazione al
    lettore vince sul punto di ripresa.
  - la **partenza coi sottotitoli** (`attesaSottotitoli.ts`): quelli dentro un
    MKV Jellyfin li estrae leggendo il file, la prima volta in secondi, e il
    film partiva senza. Chi li tiene accesi aspetta che ne arrivi uno, al più
    `ATTESA_MASSIMA_MS`: la partenza automatica si ferma al suo «play»
    (`suPlay`) e riparte da sé; un play premuto durante l'attesa vince, e
    «Preparo i sottotitoli… ▶ Guarda senza aspettare» compare solo a video
    fermato. Dopo il primo minuto di un episodio si chiedono già a Jellyfin
    quelli del successivo (`usePreparaProssimo`), così di solito non si
    aspetta affatto.
  - i **tempi di TheIntroDB si correggono** (`PuntiSigla.scarto`,
    `conScarto`, `correzioneFine`): sono di un'edizione, e il file può averne
    un'altra (South Park: sigla «fino a 0:43» che finiva a 0:35). Riportando
    la barra dove la sigla finisce dopo il salto, o con «📍 La sigla finisce
    qui», lo scarto vale per tutta la serie; «Torna ai tempi di TheIntroDB»
    lo toglie.
  - il **prossimo episodio** come sulle piattaforme di streaming
    (`ProssimoEpisodio`, da `ComandiSigla`): in basso a destra sopra la
    barra, col fotogramma e il titolo dal catalogo (`useEpisodiStagione`),
    «Prossimo · S27 · E5», «Inizia alla fine di questo episodio» durante la
    sigla finale e il conto alla rovescia a episodio finito, «▶ Guarda ora»
    e «Annulla». Chi guarda la sigla finale («fino alla fine») lo vede solo
    nei titoli di coda e nell'ultimo minuto e quaranta (`cartelloProssimo`,
    `SECONDI_CARTELLO_PROSSIMO`): coi titoli di TheIntroDB di Shōgun
    copriva per cinque minuti la scena e i sottotitoli. Con «passa subito»
    compare coi titoli, perché è da lì che si salta.
  - la **maratona di una saga** (`maratona.ts`, `useViciniNelLettore`): un
    film aperto da una saga dell'elenco o dal cofanetto della Cineteca porta
    la coda dei suoi film nello stato della navigazione (`state.coda`,
    `statoPerLettore`, `codaDiDischi`), e il lettore la usa come gli episodi:
    ⏮ ⏭, N e P, la schermata di blocco, e a film finito il «Prossimo film»
    («Prossimo · 3 di 60») col conto alla rovescia. La serie vince sempre.
    Sulla saga aperta «▶ Guarda di fila» parte dal film a metà, se no dal
    primo non visto dopo l'ultimo visto (`daDoveCominciare`); lo stesso
    pulsante sta sotto la custodia di un cofanetto nella Cineteca. Le raccolte di
    corti (i Looney Tunes) si guardavano tornando all'elenco a ogni film;
    farne una serie avrebbe perso le schede dei film.
  - la **sincronia automatica dei sottotitoli** («🎧 Sincronizza da solo»,
    `SincronizzaDaSolo`, `sincroniaAutomatica.ts`): per un minuto e mezzo di
    film (solo mentre va) un analizzatore nella catena audio della modalità
    notte (`assicuraCollegato`, `analizzatoreDi`) misura l'energia nella
    banda della voce; poi si prova ogni spostamento a passi di un quarto di
    secondo fino a ±15 s e si tiene quello in cui «si parla» e «c'è una
    battuta» vanno più d'accordo, solo se si stacca nettamente dagli altri
    (`STACCO_MINIMO`). Gli stessi limiti della modalità notte sulle sorgenti;
  - l'**ambilight** (`Ambilight`): dietro il riquadro il video disegnato a
    32×18, ingrandito e sfocato, qualche volta al secondo. Non legge mai i
    pixel (un video di un'altra origine si può disegnare, non leggere); a
    schermo intero e con meno animazioni non c'è.
  - **«Nelle puntate precedenti»** (`PuntatePrecedenti`,
    `puntatePrecedenti.ts`, `api/riassunto.ts`): sotto un episodio (non il
    primo) di una serie riconosciuta, a richiesta, Claude riassume la storia
    fin qui dalle trame TMDB degli episodi **prima** di quello (la stagione e
    le due prima, al più 40): di quelli dopo non sa niente, quindi non può
    anticiparli, e anche il server scarta ciò che viene dopo. Costa un
    credito AI la prima volta; poi si ricorda (`ciak:riassunto:`,
    ricostruibile).
  - il video del server di casa si **copia** invece di convertirlo quando il
    browser lo decodifica (`codecBrowser.ts`: HEVC a 8 e 10 bit, AV1, chiesti
    a Media Source; mai il Dolby Vision senza strato HDR10): convertire un
    HEVC era il lavoro che la CPU del NAS non reggeva, e il film si fermava a
    caricare. `parametriVideo` in `jellyfin.ts` chiede `VideoCodec`
    «h264,hevc» (Jellyfin converte nel primo, copia se il file è in uno
    qualunque), un bitrate che non impedisca la copia (Jellyfin copia solo
    entro quello chiesto: un Blu-ray da 30 Mbps col tetto di 20 si
    riconvertiva) e, solo convertendo, al più 1080p, con un bitrate che
    tiene conto di ciò che si perde (`bitrateConversione`: il doppio da HEVC,
    VP9 e AV1, almeno 8 Mbps in alta definizione e una volta e mezza a 60
    fotogrammi: un walkthrough di YouTube in VP9 1080p60 convertito a 6 Mbps
    si impastava). Se il browser poi la
    copia non la legge, `useFlussoCasa` torna all'H.264 una volta. La scorta
    di hls.js è di due minuti (150 MB): il tetto di 60 MB a 20 Mbps erano 24
    secondi;
  - il **bollino di come arriva il video** (`ComeArriva`, `comeArriva.ts`,
    `useFlussoCasa().arrivo`), solo dal server di casa e solo quando c'è da
    dire (`daMostrare`: un 1080p diretto è il caso normale, e il bollino sopra
    ogni episodio era rumore): in alto a sinistra,
    coi comandi ma solo per qualche secondo (`DURATA_BOLLINO_MS`: col film
    in pausa o il mouse sul lettore copriva l'angolo per tutto il tempo;
    torna quando i comandi ricompaiono, e aperto o sotto il mouse non
    scade), «4K HDR · diretto» quando il file arriva com'è o copiato,
    «convertito a 1080p» quando Jellyfin converte, col perché nel
    suggerimento, nella descrizione per i lettori di schermo e, toccandolo,
    sotto (sul tablet un suggerimento non compare): questo browser non legge
    l'HEVC, Dolby Vision senza strato HDR10, H.264 a 10 bit, il ripiego a
    solo H.264, la connessione lenta. Non si nomina mai il browser: non si
    sa quale sia. La decisione si rilegge con le regole di `parametriVideo`
    (`copiabile`): chi cambia quelle cambia anche `comeArriva`, o il bollino
    mente. La misura viene dalle dimensioni vere (`misuraDi`, anche
    l'altezza: un 4:3 è 1440×1080), non dal nome del file. Dice ciò che
    Ciak ha chiesto, non ciò che Jellyfin ha fatto. L'avviso «Ripreso da…»
    sta sotto il bollino, nello stesso angolo, che lascia passare i tocchi
    (`pointer-events-none`, e chi ci sta dentro se li riprende);
  - **«Converti in 4K»** (Impostazioni → `Conversione4kImpostazioni`,
    `conversione4k.ts`, `ciak:conversione-4k`: una scelta del dispositivo,
    spenta di partenza, non una copia ricostruibile): con l'accelerazione
    hardware di Jellyfin (QuickSync) un video sopra il Full HD che va
    convertito resta alla sua misura, al più 3840×2160, invece di scendere
    a 1080p. `parametriVideo` la riceve come parametro (`in4k`: la legge
    `useFlussoCasa`, una volta, aprendo il film) e vale solo convertendo:
    ciò che si copia e la qualità ridotta restano com'erano. Il bitrate è
    da 4K (`bitrateConversione`: almeno 16, al più 40 Mbps) e la misura si
    scrive sempre (`MaxWidth`): quando il bitrate chiesto è sotto quello del
    file Jellyfin sceglie la misura da sé, e sotto i 28 Mbps un 4K lo
    rimpicciolisce a 1440p;
  - hls.js si carica solo quando Jellyfin converte, e nella versione
    **light** (`hls.js/light`, i tipi in `src/hls-light.d.ts`): Jellyfin
    manda una lingua per flusso e niente sottotitoli dentro, che è ciò che la
    light non sa fare. Chi chiede a Jellyfin lingue alternative o sottotitoli
    nel flusso HLS torna alla versione intera.
- **Cerca nei dialoghi** (`/streaming/dialoghi`, `DialoghiPage`,
  `dialoghi.ts`): un indice delle battute in IndexedDB
  (`indiceDialoghi.ts`, non localStorage: sono centinaia di righe a film).
  Si riempie da sé col sottotitolo che il lettore carica
  (`useIndiceDialoghi`, l'italiano prima, via i «solo cartelli»), e in una
  volta coi sottotitoli della cartella (`sottotitoliDellaCartella`, le
  regole del lettore) e con quelli accanto ai file del server di casa
  (`sottotitoliEsterniCasa`; quelli dentro i file no: Jellyfin leggerebbe
  ogni film intero, ed entrano guardando). Una battuta trovata apre il film poco prima di lei.
  Si cerca senza accenti né maiuscole, anche a cavallo di due sottotitoli.
- **Il tuo anno in videoteca** (`/streaming/anno`, `AnnoVideotecaPage`,
  `annoVideoteca.ts`): il riepilogo dell'anno da `user_streaming` (quando
  si è finito ogni video, quanto se n'è visto) e, per il genere, dai fatti
  dei titoli già in cache. Il genere conta per titolo, non per episodio.
- **Il tuo anno** (`/anno`, `AnnoPage`, `annoArchivio.ts`): lo stesso
  riepilogo per tutto l'archivio, dal diario e dagli episodi spuntati
  (`user_episodes.watched_at`), con regista, attore e generi dai fatti in
  cache delle Statistiche (un titolo che non hanno letto conta nei numeri,
  non nei nomi). Dal Diario e dalle Statistiche.
- La **valigia** (`/streaming/valigia`, `ValigiaPage`, `valigia.ts`,
  `useValigia`) la **riempie chi parte**: parte vuota, si cerca nella
  videoteca (`videoDellaValigia`: tutto, riconosciuto o no, tranne il già
  salvato) e si aggiunge; la scelta si ricorda sul dispositivo
  (`ciak:valigia-scelti`). Ciak dice solo se ci sta nel tempo (giorni per ore
  al giorno) e nello spazio (`totaleValigia`, `spazioUtile`: oltre lo spazio
  non si salva), e propone dei **suggerimenti** che entrano solo se li si
  aggiunge (`candidatiValigia`: i film a metà, gli episodi dopo l'ultimo visto
  delle serie cominciate, i «da vedere» della videoteca). Prima la riempiva da
  solo, con cose che non si erano scelte. Si salva in fila con gli stessi
  meccanismi del lettore (`copiaFilmInCiak`, `copiaDaCasa`, coi sottotitoli
  del server: `sottotitoliPerCopia`).
- La **ricerca unica** (`RicercaUnica` in `Layout`, `ricercaUnica.ts`):
  Ctrl+K (⌘K) da ogni pagina, o il 🔎 della barra (che manda
  `EVENTO_CERCA_OVUNQUE`). Videoteca (dalla copia dell'ultima lettura) e
  archivio si cercano senza rete mentre si scrive; il catalogo dopo una
  pausa. Ogni risultato porta alla cosa da fare: un film della videoteca
  parte, una serie si prende dalla cineteca, il resto apre la scheda. Trova
  anche le **pagine** (`PAGINE`, `nellePagine`: per nome e per le parole che
  si direbbero, «doppioni» → Salute, «oscar» → Premi; una pagina nuova va
  aggiunta lì), e prima di scrivere mostra gli **aperti di recente**
  (`apertiDiRecente.ts`, `ciak:aperti-di-recente`, gli ultimi sei titoli di
  cui si è aperta la scheda, da `useRicordaAperto`).
- La **scheda di un titolo** ha la **modalità senza spoiler** (`senzaSpoiler.ts`,
  `EpisodioRiga`, «🙈 Senza spoiler», ricordata in `ciak:senza-spoiler`,
  accesa di partenza): degli episodi non visti niente trama e fotogramma
  sfocato, finché non li si scopre uno per uno. Gli **episodi** sono come
  sulle piattaforme (`SeasonsSection`, `EpisodioRiga`): la stagione si sceglie
  da una tendina («Stagione», accanto al titolo «Episodi»; con una stagione
  sola non c'è: un pulsante per stagione, con South Park, erano ventisette),
  e ogni riga ha il fotogramma grande, il titolo, «E1 · 63 min», la data e la
  trama su tre righe; sul telefono la trama passa sotto il fotogramma. Il «▶»
  degli episodi della videoteca sta sul fotogramma, che è tutto cliccabile.
  L'episodio da cui riprendere porta l'etichetta **«Prossimo»**
  (`episodioDaRiprendere` in `prossimoEpisodio.ts`: il primo non visto dopo
  l'ultimo visto, anche nella stagione dopo, e niente su una serie mai
  cominciata); «l'ultimo visto» lì è il più avanti nella serie, non il più
  recente, perché la scheda sa quali episodi sono spuntati e non quando. Se
  sta in un'altra stagione, accanto all'avanzamento «Prossimo: S2 · E1 →» ci
  porta. Negli E2E la stagione si sceglie con `selectOption`, e le righe sono
  voci di un elenco (`listitem`). La testata prende i colori
  della locandina (`coloriLocandina.ts`, `useColoriLocandina`,
  `TestataLocandina`), scuriti finché il testo resta leggibile; se l'immagine
  non si lascia leggere resta l'aspetto di sempre. Nella testata il titolo è
  il suo logo quando TMDB ne ha uno (`MediaDetail.logoPath`, `LogoTitolo`),
  accanto alla durata ci sono le stagioni e l'età consigliata
  (`MediaDetail.eta`, le stesse classificazioni del profilo bambini), e dietro
  parte da solo il **trailer in sottofondo** (`TrailerSottofondo`,
  `trailerSottofondo.ts`): dopo `ATTESA_MS` di scena ferma, muto, da
  `youtube-nocookie.com`. Il riquadro si mostra solo quando YouTube dice che
  il video suona (`statoDaMessaggio`: ci si mette in ascolto con `ASCOLTO`,
  e conta solo un messaggio che viene da quel riquadro): un video tolto o non
  incorporabile lascerebbe un cartello d'errore dietro il titolo. A trailer
  finito torna la scena; fuori dallo schermo va in pausa. Pulsanti tondi
  nell'angolo: guardarlo, l'audio, e fermarlo (`ciak:trailer-sottofondo`, una
  scelta del dispositivo: fermato, non riparte nelle altre schede). Il
  trailer è quello scelto a mano se c'è (`useTrailerScelto`, lo stesso della
  sezione). **Guardarlo** («⛶» o «▶ Guarda il trailer» della sezione) è la
  testata che diventa lo schermo (`cinema` in `TitleDetail`): il video intero
  e pieno, da capo e con l'audio, la testata che cresce fino al 16:9, il
  testo nascosto e irraggiungibile (`inert`); Esc, «✕» o la fine tornano
  indietro. Dove il trailer va in testata la sezione «Trailer» non ripete il
  riquadro (era un doppione dello stesso video): restano «▶ Guarda il
  trailer» e il modo di cambiarlo; dove non va (telefono, meno animazioni,
  un video che YouTube non lascia incorporare, `onNonVa`) c'è il riquadro di
  sempre. Non parte con meno
  animazioni, senza rete, risparmiando dati o sotto i 768 pixel
  (`puoPartire`). Negli E2E `mockTmdb` intercetta anche quel YouTube, con un
  lettore finto che risponde come il vero. Sotto la testata «Vai a»
  (`IndiceScheda`: pulsanti con `scrollIntoView`, non àncore, che
  `ScrollManager` riporterebbe in cima); di una serie gli episodi vengono
  subito dopo «Dove guardarlo», poi trailer (`TrailerTitolo`, largo al più
  `max-w-3xl`), cast e scheda tecnica.
- Le **Statistiche** raccontano anche il tempo (`statsTempo.ts`,
  `StatsNelTempo`): i giorni di fila, rispetto all'anno prima alla stessa
  data, le scoperte (registi mai visti prima) e i generi di ultimo periodo
  (con soglie, per non inventare tendenze).
- I **caricamenti** dei posti più visti sono sagome (`Scheletri.tsx`, una
  sola etichetta per i lettori di schermo), e fra le pagine c'è un passaggio
  breve (`passaggioPagina.ts`): solo dissolvenza per la Cineteca, niente per
  il lettore, mai una trasformazione che resti sull'antenato (romperebbe
  `position: fixed`).
- Il **profilo bambini** (`profiloBambini.ts`, `useProfiloBambini`,
  Impostazioni → `ProfiloBambiniImpostazioni`, `GuardiaBambini` in `Layout`):
  una scelta del dispositivo, col PIN (se ne tiene l'impronta). Il filtro sta
  in un posto solo, `useElencoVideoteca`, così vale per elenco, Cineteca,
  valigia e Salute: un titolo si vede solo con un'età nota entro il limite
  (`etaConsigliata.ts`, dalle classificazioni che `fetchTitleFacts` chiede
  insieme ai fatti: `release_dates` e `content_ratings`). Le altre pagine
  riportano alla videoteca, la barra si riduce e la ricerca unica tace.
- La **Cineteca si addobba per la stagione** (`stagioneCineteca.ts`):
  Halloween (1 ottobre–2 novembre: horror e la parola chiave `halloween`) e
  Natale (1 dicembre–6 gennaio: le parole chiave natalizie, che il filtro dei
  fatti tiene con `PAROLE_STAGIONI`). L'espositore dei consigliati diventa
  quello della festa, coi titoli amati prima, e i neon prendono i colori
  della festa; con meno di due titoli adatti niente addobbi. Si spengono
  dalle Impostazioni (`AddobbiImpostazioni`, `CHIAVE_ADDOBBI`: una scelta,
  non una copia ricostruibile).
- Sul telefono e sul tablet la Cineteca ha la **levetta** (`LevettaNegozio`,
  `levetta.ts`): in su avanti, di lato si gira, spinta fino in fondo si
  corre. I suoi comandi si sommano ai tasti in `useCamminata`
  (`muoviLevetta`).
- Sul telefono e sul tablet (sotto i 1280 pixel) c'è la **barra in basso**
  (`BarraInBasso`, `barraInBasso.ts`): Sala, Cerca, Videoteca, Liste e
  «☰ Altro», che apre il menu della barra in alto (`EVENTO_APRI_MENU`).
  Toccare la voce della pagina aperta riporta in cima. Non c'è senza login,
  col profilo bambini, nel lettore e nella Cineteca (`barraNascosta`). Sul
  telefono «Esci» sta nel menu, e il piede della pagina, gli avvisi
  (`ToastHost`) e «Installa» stanno sopra la barra.
  Nelle pagine interne (scheda, persona, saga, Statistiche…: `paginaInterna`)
  c'è «← Indietro» (`TornaIndietro`, `tornaIndietro.ts`), su ogni schermo (in
  fondo alle schede un «← Torna alla ricerca» fisso sbagliava strada arrivando
  dalla Sala): l'app installata non ha il tasto del browser; arrivati da fuori (`history.state.idx` a 0)
  porta alla Sala invece di uscire da Ciak. Nella videoteca sul telefono resta
  fuori solo la ricerca: ordine, generi, «Da sistemare» e «Crea una saga» sono
  in «Filtri» (`FiltriVideoteca`, che da sm in su li mette in fila con
  `sm:contents`). Nel lettore (`ToccoVideo`) il doppio tocco ai lati salta di
  10 s e i tocchi che seguono sullo stesso lato ne aggiungono altri 10
  (`FINESTRA_RAFFICA_MS`); tenendo premuto si va al doppio della velocità.
- **localStorage è piccolo** (circa 5 MB per sito) e Ciak ci tiene molte
  copie: quando finiva, la sessione del login non si salvava e ricaricando si
  era fuori. Il login scrive con `scriviFacendoPosto` (`spazioLocale.ts`), che
  toglie i rimasugli delle versioni vecchie e poi le copie ricostruibili,
  mai le scelte dell'utente. Una cache nuova in localStorage aggiunge il suo
  prefisso a `RICOSTRUIBILI`, e tiene solo ciò che serve (delle parole chiave
  di TMDB, solo quelle dei sottogeneri).
- La **sincronia dei sottotitoli** si sposta con G e H (un quarto di secondo)
  o **si scrive** (`RigaSottotitoli`: toccato «prima di 0,50 s ✎», un campo;
  `spostamentoDaTesto` legge «-30», «+1,5», «prima 30»; Invio o uscire lo
  applica, Esc no; `scrivi` in `useSceltaSottotitoli` lo tiene al centesimo,
  non sui passi): trenta secondi coi pulsanti erano centoventi clic.
- Il lettore prende i **sottotitoli e le lingue dell'audio dai file accanto al
  video** (`FilmAperto.vicini`); un sottotitolo trovato online si salva lì
  accanto se il browser lascia scrivere (`FilmAperto.scrivi`), se no in Ciak
  (`sottotitoliSalvati.ts`).
- **Cancellare dal disco** (`cancellaDalDisco`) toglie per davvero, senza
  Cestino: video, sottotitoli, lingue dell'audio e cartelle rimaste vuote,
  mai la cartella collegata né le schede (`pianoCancellazione.ts`). Chi lo
  chiama chiede conferma e dice che non si recupera. Solo con le maniglie: il
  modo «scelta» lascia solo leggere, e lo si dice.
- Le chiavi Anthropic e TMDB vivono **solo** lato server (`api/`), mai con
  prefisso `VITE_`: con quel prefisso finiscono nel bundle, dove chiunque le
  copia. Il catalogo passa da `/api/tmdb`, che tiene una **lista dei percorsi
  consentiti**: usare un endpoint TMDB nuovo vuol dire aggiungerlo lì, altrimenti
  la richiesta torna 400. Un proxy che serve tutto è un proxy che useranno al
  posto nostro.

- Le **liste dei premi** (`src/lib/premi.ts`, pagina `/premi`) vengono da
  **Wikidata**, interrogato dal browser (SPARQL, libero e senza chiave): TMDB
  non sa nulla dei premi, e una lista scritta a mano invecchierebbe ogni anno.
  Wikidata dà l'anno e l'id TMDB, la card la dà TMDB. Una categoria si trova
  per codice Q solo se verificato, altrimenti per il titolo della sua voce
  sulla Wikipedia inglese (stabile e unico): un codice indovinato a memoria
  porta a una lista sbagliata. La voce si traduce in codice con l'API di
  Wikidata (`wbgetentities`, istantanea, poi salvata), e la query SPARQL parte
  **sempre** da un codice: cercare il premio per nome dentro la query faceva
  scorrere a Wikidata tutti i premi, oltre il suo minuto di tempo massimo.
  Anche col codice, l'ordine della query è scritto a mano con
  `hint:Query hint:optimizer "None"` e senza `UNION`: lasciato
  all'ottimizzatore, partiva da tutti i «per l'opera» del mondo. I premi a una persona (attori, regia,
  fotografia) stanno sulla persona, col film in «per l'opera» (P1686). La
  scheda di un titolo mostra i suoi premi (`PremiVinti`). La lista si tiene
  una settimana in `localStorage`; negli E2E `mockTmdb` intercetta anche
  Wikidata (opzioni `wikidata` e `wikidataVoci`).

## Ciak sul NAS

Ciak gira solo sul NAS di casa (`nas/LEGGIMI.md` per l'utente). Vercel e il
Supabase nel cloud sono stati tolti: un deploy rimasto acceso scriveva ancora
nel database vecchio. Le `VITE_SUPABASE_…` della build valgono solo in
sviluppo (`leggiConfigurazione`): non rimetterle in produzione. Un container solo, `ciak` (`Dockerfile`,
`server/`), serve l'app, esegue le funzioni di `api/` con la forma di
richiesta e risposta di Vercel, e inoltra `/auth/v1` e `/rest/v1` al login e
alle tabelle di un Supabase ridotto (`nas/docker-compose.yaml`: database,
login, tabelle, pannello, backup notturno, migrazione una tantum). GitHub
costruisce l'immagine a ogni merge (`.github/workflows/immagine.yml`) e il NAS
la scarica da solo.

- PostgREST non comprime: il server comprime lui le risposte di `/rest/v1` e
  `/auth/v1` a chi le accetta (`daComprimere` in `server/ciak.ts`). La
  videoteca erano 6 MB a ogni apertura. Per lo stesso motivo `user_streaming`
  si legge con le sue colonne (`COLONNE_VOCE`, mai `*`), e i pulsanti
  «Guarda» di Sala, schede e liste (`useVideoteca`) leggono solo le righe con
  un titolo o a metà (`elencaStreamingConTitolo`).
- Una funzione nuova in `api/` va aggiunta anche a `server/funzioni.ts`, o sul
  NAS risponde 404: `server/funzioni.test.ts` lo controlla.
- I valori pubblici che il browser legge (Supabase, VAPID, tetto AI) passano da
  `src/lib/configurazione.ts`, mai da `import.meta.env` direttamente: sul NAS
  li scrive il server in index.html (`window.__CIAK__`), e l'immagine è la
  stessa per ogni NAS.
- Sul NAS Supabase sta sulla stessa origine dell'app: il service worker non
  deve mai servire `/rest/v1` e `/auth/v1` dalla cache. Né `/api/`: le
  funzioni del server danno dati che cambiano, e servite cache-first
  restavano per sempre quelle della prima volta (una copertina di gioco
  corretta sul server arrivava ancora sbagliata). Togliere qualcosa dalla
  cache del worker vuol dire anche alzare `CACHE` in `public/sw.js`, perché
  ciò che c'è già sparisca all'attivazione.
- `ciak` legge tutto il `.env` (`env_file: .env`, lo controlla
  `chiaviNas.test.ts`): il `docker-compose.yaml` del NAS è la copia
  dell'installazione e non si aggiorna con l'immagine, e una chiave elencata
  solo in `environment:` non arrivava (STEAMGRIDDB_API_KEY). L'elenco in
  `environment:` resta, coi valori predefiniti.
- Una variabile nuova in `nas/docker-compose.yaml` senza valore predefinito va
  prodotta anche da `nas/chiavi.html` (il generatore del `.env`, che lavora sul
  PC dell'utente): lo controlla `src/lib/chiaviNas.test.ts`.
- Da **fuori casa** si arriva al NAS solo con Tailscale: le Impostazioni
  hanno il promemoria («🌍 Da fuori casa», `FuoriCasaImpostazioni`,
  `fuoriCasa.ts`). L'indirizzo non sta nel codice: `main.tsx` lo ricorda la
  prima volta che Ciak si apre da un indirizzo `…ts.net`
  (`ciak:indirizzo-fuori-casa`), così si sa dire anche aperti da casa; e se il
  server di casa è collegato con un indirizzo che risponde solo in casa
  (`soloDiCasa`: 192.168…, il nome del NAS, `.local`) lo si avvisa, perché
  fuori la videoteca si vedrebbe ma i video non partirebbero.
- I file `supabase/schema_vN_*.sql` sul NAS si lanciano dal pannello
  (`https://…:8444`, SQL Editor), come prima nel SQL Editor del cloud.

## Struttura

```
src/pages/       una per schermata (code-split)
src/components/  componenti condivisi
src/lib/         accesso ai dati, logica pura (+ test unitari)
src/lib/tmdb/    il catalogo, diviso per responsabilità
api/             funzioni lato server (AI, proxy TMDB, cron avvisi), eseguite da server/
server/          il server del NAS: app, funzioni di api/, porta verso Supabase
nas/             Ciak sul NAS: docker-compose, generatore del .env, migrazione, backup
e2e/             test end-to-end + mock
supabase/        schema SQL e policy
strumenti/       script per il PC dell'utente (preparare i video per la cartella)
```

`src/lib/tmdb.ts` è una **facciata**: ri-esporta e basta. Il codice vero sta in
`src/lib/tmdb/` — `client` (la richiesta al proxy), `raw` (le forme che TMDB
manda e la loro normalizzazione), `titles` (quale titolo è leggibile),
`discover`, `browse`, `detail`, `people`, `collections`, `companies`,
`community` (recensioni e liste pubbliche degli utenti: Letterboxd non ha
un'API pubblica, TMDB sì).

Una funzione nuova va nel modulo giusto e si ri-esporta dalla facciata, così le
pagine continuano a importare da `../lib/tmdb`. Il file era arrivato a 1376
righe perché aggiungere lì era sempre la strada più corta: due test in
`tmdb.test.ts` tengono in piedi la divisione — uno controlla che la facciata
esponga ancora tutto, l'altro che nessun modulo superi le 400 righe. Se un
modulo cresce davvero, si divide ancora; quello che non deve succedere è
tornare alla discarica per inerzia, una funzione alla volta.

Lo stesso vale per le pagine: stanno sotto le 600 righe
(`src/lib/dimensioniPagine.test.ts`). Il lettore e la videoteca erano arrivati
a 1222 e 1044; ora la logica sta in hook (`src/lib/use*.ts`: `useFileDelDisco`,
`useSigleLettore`, `useElencoVideoteca`…), il calcolo puro in `src/lib` coi suoi
test (`elencoVideoteca.ts`) e i pezzi d'interfaccia in `src/components/`.
Così anche la Ricerca (814 righe: `useRicercaCatalogo`, `filtriRicerca.ts`) e
il Diario (717: `useDiario`, `diaryTimeline.ts`), le ultime eccezioni: ora
nessuna pagina ne ha, e `ECCEZIONI` resta vuota. Una pagina che cresce si
divide, non si alza il tetto.

## Schema del database

I file `supabase/schema_vN_*.sql` si eseguono **a mano** nel SQL Editor di
Supabase, mentre il codice si aggiorna da solo a ogni deploy: i due si possono
separare, ed è già successo (una funzione in produzione prima della sua
tabella).

Per questo esiste il registro `schema_version`. Ogni nuovo file SQL:

1. si chiude registrando la propria versione —
   `insert into public.schema_version (version) values (N) on conflict do nothing;`
2. porta con sé l'aumento di `SCHEMA_RICHIESTO` in `src/lib/schemaVersion.ts`.

Se le due cose non viaggiano insieme il registro mente, che è peggio di non
averlo. Quando il database resta indietro, `SchemaBanner` lo dice in cima a
ogni pagina invece di lasciare che l'utente lo scopra da un salvataggio muto.

Chi aggiunge una tabella con dati dell'utente la aggiunge anche a
`TABELLE_ESPORTATE` (`src/lib/exportData.ts`), altrimenti il backup che
l'utente scarica è silenziosamente incompleto. Cache, contatori e iscrizioni
push restano fuori di proposito.

## Git

Si lavora su un branch dedicato, mai direttamente su `main`; ogni lavoro
finisce in una pull request con la CI verde prima del merge.
