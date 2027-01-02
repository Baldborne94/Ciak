# Ciak sul NAS

Tutto Ciak in casa: l'app, i tuoi dati (liste, voti, visti, diario) e i loro
backup stanno sul NAS, accanto a Jellyfin. Fuori restano solo i servizi da cui
Ciak prende le informazioni: il catalogo di TMDB, Claude per le funzioni AI,
OpenSubtitles per i sottotitoli.

Si apre da `https://<nome del NAS>.<tua rete>.ts.net:8443`, attraverso
Tailscale: lo stesso indirizzo di Jellyfin, con `:8443` in fondo.

## Cosa gira

| Container | Cosa fa |
| --- | --- |
| `ciak` | L'app, le sue funzioni (AI, catalogo, avvisi), la porta verso il database |
| `ciak-db` | Il database (PostgreSQL di Supabase) |
| `ciak-auth` | Il login, con email e password di sempre |
| `ciak-rest` | Le tabelle, con le stesse regole di accesso di prima |
| `ciak-studio`, `ciak-meta` | Il pannello di Supabase, per i file SQL (`:8444`) |
| `ciak-backup` | Una copia del database ogni notte alle 4, in `dati/backup` |
| `ciak-monitor-backup` | Ogni 15 minuti verifica l'ultima copia in sola lettura. Comunica a Ciak solo stato e ora del controllo |
| `ciak-prepara` | A ogni avvio, le password interne del database; poi resta in attesa |
| `ciak-aggiorna` | Scarica le versioni nuove di Ciak da sola, ogni ora |

Su un DXP2800 con 8 GB tutto insieme usa circa 700 MB di memoria (il pannello da solo la metà).

## Prima volta

### 1. La cartella

Sul NAS, nella cartella condivisa `docker` (quella dove c'è già `tailscale`),
crea una cartella `ciak` e copiaci dentro il contenuto della cartella `nas/` di
questo progetto: `docker-compose.yaml`, `chiavi.html` e la cartella
`script`.

Il modo più semplice: su GitHub, pagina del progetto → «Code» → «Download ZIP»,
apri lo ZIP e copia la cartella `nas` così com'è.

### 2. Il file delle impostazioni

Apri `chiavi.html` con un doppio clic (si apre nel browser, lavora senza
internet: niente lascia il PC) e compila i campi:

- **Indirizzo di Ciak**: quello Tailscale del NAS, con `:8443` in fondo.
- **Le chiavi dei servizi**: si prendono dai servizi stessi (la pagina dice
  dove). Le chiavi delle notifiche lasciale vuote: le crea la pagina.

Premi «Crea il file», poi «Scarica»: arriva `env.txt`. Mettilo nella cartella
`docker/ciak` del NAS e rinominalo **`.env`** (col punto davanti, senza
estensione).

Il `.env` contiene le password del database: non mandarlo a nessuno e non
metterlo su GitHub.

### 3. Tailscale

Nella cartella `docker/tailscale` apri `serve.json` (di solito in `config`)
col Blocco note e mettici questo (Jellyfin resta com'era, sulla 443).

Prima guarda cosa c'è già: se una porta è usata da un altro servizio (per
esempio la 8443 da Navidrome), lascia quella com'è e scegline un'altra per
Ciak, e usa la stessa nell'indirizzo del `.env` (`INDIRIZZO_PUBBLICO`).

```json
{
  "TCP": {
    "443": { "HTTPS": true },
    "8443": { "HTTPS": true },
    "8444": { "HTTPS": true }
  },
  "Web": {
    "${TS_CERT_DOMAIN}:443": { "Handlers": { "/": { "Proxy": "http://127.0.0.1:8899" } } },
    "${TS_CERT_DOMAIN}:8443": { "Handlers": { "/": { "Proxy": "http://127.0.0.1:8900" } } },
    "${TS_CERT_DOMAIN}:8444": { "Handlers": { "/": { "Proxy": "http://127.0.0.1:8901" } } }
  }
}
```

Poi nell'app Docker del NAS riavvia il progetto `tailscale`.

### 4. Avvio

Nell'app Docker del NAS: «Progetto» → «Crea» → come percorso la cartella
`docker/ciak` (trova da sé `docker-compose.yaml`) → avvia.

La prima volta scarica circa 2 GB di immagini: qualche minuto.

### 5. Entra

Apri `https://<nome del NAS>.<tua rete>.ts.net:8443`. Le iscrizioni da fuori
sono chiuse: per creare il tuo account la prima volta aggiungi al `.env`
`DISABLE_SIGNUP=false`, riavvia il progetto, iscriviti dalla pagina di Ciak,
poi togli la riga e riavvia di nuovo.

Su ogni dispositivo: installa l'app dalla pagina, collega il server di casa
(Videoteca → «Collega il server di casa», una volta per account), sul PC la
cartella, e le notifiche dalle Impostazioni se le vuoi.

## Ogni giorno

**Aggiornamenti.** Quando una modifica entra in `main`, GitHub costruisce
l'immagine nuova e `ciak-aggiorna` la scarica entro un'ora, poi riavvia solo
`ciak`. Il database resta acceso. La build avvia anche il server senza
chiavi e verifica versione, pagina iniziale e modulo JavaScript prima di
pubblicare l'immagine.

### Aggiornamento con ripristino automatico

Per proteggere anche il passaggio sul NAS si può sostituire Watchtower con
`script/aggiorna-ciak.sh`. L'attivazione si fa una volta sul NAS. Il merge
non cambia la pianificazione installata. Usare Bash, flock, curl e Docker
Compose v2. Il processo deve poter usare Docker. Installare lo script in
una directory amministrativa e controllare che solo amministratori fidati
possano modificare i file Compose, gli override e il relativo ambiente.

1. Verificare che Ciak risponda su `http://127.0.0.1:8900/versione.json`.
   Annotare gli stessi file Compose, nello stesso ordine, usati per l'avvio.
   Sospendere la pianificazione precedente fermando solo `ciak-aggiorna`
   e disabilitandone il riavvio automatico. Se viene ricreato con l'intero
   progetto, il nuovo script si ferma per evitare due aggiornamenti simultanei.
2. Eseguire il comando seguente con il percorso locale corretto. Dopo la
   directory di stato aggiungere solo gli override realmente installati,
   compresi quelli per monitoraggio e lettura sigle quando presenti.

   ```sh
   bash /usr/local/sbin/aggiorna-ciak.sh /volume1/Docker/ciak /var/lib/ciak-aggiorna
   ```

3. Pianificare lo stesso comando ogni ora, conservando il log e segnalando
   le uscite diverse da zero. Evitare Update manuali durante l'esecuzione.
   Controllare anche la versione HTTPS da un dispositivo Tailscale.

La candidata parte senza rete, volumi o credenziali. Il cambio riguarda solo
`ciak` con `--no-deps`. Durante la sostituzione è possibile un breve 502.
Servono tre controlli locali consecutivi su versione e home. Se falliscono,
lo script ricrea Ciak con l'immagine locale precedente e verifica anche
quella. Un cambio interrotto viene recuperato alla prossima esecuzione.
La revisione respinta resta esclusa fino a una nuova immagine. Non cancellare
`ciak-ripristino:precedente` o la directory di stato durante il recupero.
Se il servizio era già irraggiungibile prima della prova, esaminare i log
del container prima di un nuovo rilascio. Per tornare a Watchtower, disattivare
il nuovo compito, verificare che non ci sia un recupero pendente e ricreare solo
`ciak` con la configurazione originale e l'immagine verificata, poi riattivare
`ciak-aggiorna`.

Se `ciak-aggiorna` dice che non può scaricare `ghcr.io/baldborne94/ciak`, il
pacchetto su GitHub è privato: su GitHub → il tuo profilo → «Packages» →
`ciak` → «Package settings» → «Change visibility» → «Public». Nell'immagine non
c'è nessuna chiave: le chiavi stanno solo nel `.env` sul NAS.

**Schema del database.** Quando arriva un file nuovo `supabase/schema_vN_*.sql`
(Ciak lo dice in cima alla pagina), aprilo e lancialo nel pannello:
`https://<nome del NAS>.<tua rete>.ts.net:8444` → «SQL Editor».

**Backup.** In `docker/ciak/dati/backup`, uno per notte (`ciak-AAAA-MM-GG.sql.gz`),
tenuti 30 giorni (`BACKUP_GIORNI` nel `.env` per cambiarlo). Contengono i dati
privati e di accesso degli schemi `auth` e `public`. Conserva anche una copia
cifrata fuori dal NAS e custodisci separatamente il `.env`. I film, il progetto
Docker e i segreti del NAS richiedono copie proprie.

Per il [monitoraggio e il ripristino isolato](BACKUP.md) usa gli script della
cartella `script`. **Non importare un dump direttamente in ciak-db**. Gli
schemi esistono già e un'importazione parziale può mescolare dati di date diverse.

**Password dimenticata.** L'email di reimpostazione parte solo con una casella
da cui spedirla: aggiungi al `.env` `SMTP_HOST`, `SMTP_PORT`, `SMTP_UTENTE`,
`SMTP_PASSWORD` e `SMTP_EMAIL` (per Gmail: `smtp.gmail.com`, `587`, la tua
email, una «password per le app»). Senza, tutto il resto funziona lo stesso.

**Copertine dei giochi.** I video della sezione YouTube che sono di un gioco
(«… Gameplay Walkthrough …») prendono la copertina del gioco da SteamGridDB.
Serve una chiave gratuita: entra su steamgriddb.com con Steam → Preferenze →
«API» → genera la chiave, e aggiungi in fondo al `.env` una riga
`STEAMGRIDDB_API_KEY=` seguita dalla chiave: dal PC col Blocco note
(`\\<NAS>\docker\ciak\.env`), o in SSH dalla cartella di Ciak:

```
echo 'STEAMGRIDDB_API_KEY=la-tua-chiave' | sudo tee -a .env
```

Senza la chiave i video tengono la miniatura di YouTube o il fotogramma di
Jellyfin.

**Non rifare il `.env` con `chiavi.html`**: inventa password nuove per il
database, e con quelle Ciak non entra più nel database che c'è. Una chiave
nuova si aggiunge, sempre.

Il `docker-compose.yaml` del NAS è la copia presa all'installazione: le
immagini si aggiornano da sole, lui no. Da dicembre 2026 `ciak` legge tutto il
`.env` (`env_file: .env`), quindi una chiave nuova basta aggiungerla lì. Se il
tuo `docker-compose.yaml` è più vecchio (`grep env_file docker-compose.yaml`
non trova niente), aggiungi la riga una volta sola, dalla cartella di Ciak:

```
sudo sed -i 's/^\(\s*\)container_name: ciak$/&\n\1env_file: .env/' docker-compose.yaml
```

Dopo ogni chiave nuova si ricrea `ciak` (un riavvio dall'app Docker non
rilegge il `.env`): deve dire «Recreated» o «Started», non «Running».

```
sudo docker compose up -d ciak
```

**Video fluidi: l'accelerazione hardware di Jellyfin.** Ciak chiede a
Jellyfin di copiare i video che il browser sa leggere (H.264, HEVC, AV1);
quelli che non sa leggere (vecchi AVI, DivX, audio DTS) Jellyfin li converte
mentre li manda. Senza accelerazione lo fa il processore, e un film può
fermarsi a caricare; l'N100 del DXP2800 ha la grafica Intel che lo fa da sé
(Quick Sync). Per accenderla:

1. Al container di Jellyfin va data la scheda grafica: nell'app Docker,
   Jellyfin → Modifica → dispositivi, aggiungi `/dev/dri` → `/dev/dri`; o
   nel suo docker-compose, sotto il servizio:

   ```
       devices:
         - /dev/dri:/dev/dri
       group_add:
         - "NUMERO"
   ```

   dove NUMERO è il gruppo della scheda, che si legge così:

   ```
   stat -c '%g' /dev/dri/renderD128
   ```

2. Riavvia Jellyfin. In Jellyfin: Pannello di controllo → Riproduzione →
   Transcodifica → «Accelerazione hardware»: **Intel QuickSync (QSV)**,
   dispositivo `/dev/dri/renderD128`. Spunta la decodifica per H264, HEVC,
   HEVC 10bit, VP9, VP9 10bit, AV1, MPEG2, VC1, e «Abilita la codifica
   hardware». Lascia spenta la codifica in HEVC (Ciak chiede H.264). Salva.
3. Prova: guarda in Ciak un video che va convertito (un AVI), e in Jellyfin
   → Pannello di controllo → Attività deve dire «Transcodifica» con «HW».
   Se il video non parte, prova «VA-API» al posto di QSV.

Con l'accelerazione accesa si può tenere in 4K anche un film che il browser
non legge (se no Ciak lo chiede a 1080p): in Ciak, Impostazioni → «Converti
in 4K», su ogni dispositivo che lo vuole. Nel lettore, il bollino in alto a
sinistra dice come sta arrivando il video («4K HDR · diretto», «convertito a
1080p») e, toccandolo, il perché.

## Se qualcosa non va

- **La pagina non si apre**: il progetto `ciak` è avviato? E `tailscale`, con
  la 8443 in `serve.json`?
- **«Il database di Ciak non risponde»**, o `ciak-auth` e `ciak-rest` che si
  riavviano in continuazione: guarda il registro di `ciak-prepara`, poi di
  `ciak-db` e `ciak-auth`.
- **Le funzioni AI, i sottotitoli o il catalogo non vanno**: manca la chiave
  nel `.env`. Dopo averla aggiunta, riavvia il progetto.
- Dalla rete di casa Ciak si apre anche da `http://<IP del NAS>:8900`, ma senza
  https il browser spegne notifiche e uso offline: meglio l'indirizzo Tailscale.
- **Un video del server di casa non parte, e Ciak dice che Jellyfin «non
  riesce a leggere» il file**: è un download non finito. qBittorrent crea il
  file subito alla dimensione piena e lo riempie a pezzi; se Jellyfin lo trova
  prima che sia completo, non ci capisce niente. In qBittorrent, tasto destro
  sul torrent → **Forza ricontrollo**, lascialo arrivare al 100%, poi
  «🔄 Aggiorna» in Ciak. Perché non succeda più, in qBittorrent → Opzioni →
  Download: spunta **Conserva i torrent incompleti in** con una cartella fuori
  dalle librerie di Jellyfin, e **Aggiungi l'estensione .!qB ai file
  incompleti**. Così un file entra nella libreria solo quando è finito.

## Sigle e titoli di coda

Il lettore usa i capitoli espliciti del file, poi l'indice del NAS e i tempi
di TheIntroDB v4, separatamente per apertura e coda. Il lettore invia ID TMDB,
stagione ed episodio, direttamente o tramite `/api/sigle`. La cache v4 è separata
da quella v3. Questi risultati online non modificano il rapporto della scansione
locale, che funziona anche senza rete. La musica ricorrente e
il testo su fondo scuro sono stime. Se l'audio si interrompe ma il punto
di partenza coincide, TheIntroDB può completare la sigla. In assenza di
marcatori restano le impostazioni della serie e le finestre di riserva.

La cartella `dati/tempi-file` va montata in sola lettura su `/tempi-file`
nel servizio `ciak`. Aggiornare anche il Compose delle installazioni esistenti
e ricreare solo quel servizio. Un aggiornamento della sola immagine non
aggiunge il montaggio. Il lettore chiede il nome del file sulla stessa origine
con POST, il server legge solo il JSON corrispondente al suo hash SHA-256.

Per una scansione da una copia del progetto con Node 24, FFmpeg e FFprobe,
passare prima la cartella dell'indice e poi le cartelle delle serie.

```sh
node nas/indice-sigle.mjs /percorso/ciak/dati/tempi-file "/percorso/Serie tv" /percorso/Anime
```

Separare le serie in cartelle. L'analisi confronta file vicini nella stessa
cartella, ignora i nomi duplicati nella scansione e riusa i risultati se
dimensione e data dei file non cambiano. Non modifica i video e non accede
al database. La prima scansione può richiedere ore. I successivi avvii
riprovano anche gli episodi con errori di lettura.

Per automatizzarla, dalla copia del progetto usare `nas/sigle.yaml` come
file aggiuntivo al Compose. Impostare `CIAK_SERIE` sul percorso assoluto
della libreria e dare all'utente del container (UID 1000) lettura sui video
e scrittura sulla sola cartella dell'indice. Controllare che il percorso
host di `/indice` sia lo stesso montato da Ciak. Il servizio opzionale
`indice-sigle` si avvia senza rete, analizza un file alla volta e attende
24 ore fra scansioni. Il log riporta totali, errori e nomi ambigui.

### Monitoraggio e verifica dei marcatori

In **Impostazioni → Sigle e titoli di coda**, il riepilogo riguarda i file
del NAS. Aprendo i dettagli, Ciak associa le segnalazioni ai soli nomi
presenti nella videoteca del profilo attivo. I dati si aggiornano ogni minuto
quando la pagina è visibile. La data del rapporto e quella dell'ultimo file
sono distinte. Un episodio privo di sigla può essere legittimamente segnalato.

Su Linux, da una copia del progetto con Node 24, FFmpeg e FFprobe, dare al
verificatore gli stessi percorsi della scansione. Per una singola esecuzione
usare il primo comando, per il servizio periodico il secondo (richiede anche
`flock`, `nice` e `ionice`).

```sh
node nas/verifica-sigle.mjs /indice "/video/Serie tv" /video/Anime /video/Cartoni
sh nas/verifica-periodica.sh /indice "/video/Serie tv" /video/Anime /video/Cartoni
```

Il controllo legge la libreria e i risultati già disponibili, segnala
intervalli impossibili e durate insolite rispetto alla mediana della stagione.
Verifica fino a sei file per giro (variabile `CIAK_CAMPIONI`, zero per il
solo censimento), alternando episodi completi e sospetti. Il campionamento
consiste in brevi finestre audio e video a cavallo dei marcatori. Un cambio
di scena non garantisce che l'episodio sia finito. Per correggere usa un
capitolo esplicito o richiede due confronti audio concordi, una durata
compatibile con la stagione e un riscontro video. Il servizio attende
90 secondi tra i giri. Non scrive nel database e non avvia il lettore.

Per una sigla o coda assente, il verificatore cerca anche un capitolo
numerato di 84–96 secondi vicino all'inizio o alla fine. Confronta al
massimo quattro episodi vicini della stagione, escluso quello già usato
dall'indice. Due devono confermare la musica in tutti e sei i blocchi
del capitolo. Resta necessario il controllo video. Le verifiche già
memorizzate non vengono invalidate automaticamente.

Se manca ancora un marcatore, il verificatore confronta la musica e il
montaggio con due episodi vicini anche senza capitoli. Su Linux sospende
questi confronti se il carico raggiunge 2,7, la memoria disponibile scende
sotto 800.000 KiB o la pressione su disco o memoria supera le soglie.
Riprova dopo 30 secondi e conserva i risultati nel rapporto per file.

Se FFmpeg si ferma su un pacchetto audio difettoso, il controllo riprova
una volta con una soglia di errore del 2% e scarta l'audio se la durata
si discosta di oltre il 2% o di oltre 0,6 secondi. Per i marcatori ancora
assenti, `ritmo-sigle.mjs` cerca variazioni di volume comuni ad altri due
episodi della stagione anche senza mediana. Richiede stacchi visivi per
la sigla e l'apparizione del testo per la coda. Per code brevi controlla
anche che il testo sia fitto e variabile fino alla fine. Le verifiche
già memorizzate restano valide finché non cambia la firma dell'indice.

Per una coda mancante il verificatore può cercare testo chiaro o scuro
su sfondi variabili negli ultimi 55 secondi. Il modulo `titoli-animati.mjs`
misura i cambi di impaginazione per 12 secondi ed esclude il testo limitato
alla fascia inferiore, le immagini fisse e le sequenze troppo vicine alla fine.
La proposta richiede anche lo stesso ritmo audio in altri due episodi.
Il controllo è prudente e può perdere titoli con musica diversa per episodio.
Quando si aggiorna manualmente il verificatore, copiare anche questo modulo
accanto a `ritmo-sigle.mjs` e `controlli-sigle.mjs`.

In `/indice/verifiche`, `stato.json` contiene il rapporto. Ogni altro JSON
di episodio contiene la firma del risultato originale, le misure e le
eventuali modifiche. Il server le usa soltanto se la firma coincide e
i tempi sono validi. Per annullare una correzione, a verificatore fermo
spostare fuori da `verifiche` il relativo JSON. Al riavvio il controllo
potrà proporla di nuovo. Non serve cambiare il montaggio in sola lettura
di Ciak né riscrivere l'indice originale.
