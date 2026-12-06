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
`ciak`. Il database resta acceso.

Se `ciak-aggiorna` dice che non può scaricare `ghcr.io/baldborne94/ciak`, il
pacchetto su GitHub è privato: su GitHub → il tuo profilo → «Packages» →
`ciak` → «Package settings» → «Change visibility» → «Public». Nell'immagine non
c'è nessuna chiave: le chiavi stanno solo nel `.env` sul NAS.

**Schema del database.** Quando arriva un file nuovo `supabase/schema_vN_*.sql`
(Ciak lo dice in cima alla pagina), aprilo e lancialo nel pannello:
`https://<nome del NAS>.<tua rete>.ts.net:8444` → «SQL Editor».

**Backup.** In `docker/ciak/dati/backup`, uno per notte (`ciak-AAAA-MM-GG.sql.gz`),
tenuti 30 giorni (`BACKUP_GIORNI` nel `.env` per cambiarlo). Sono file normali:
puoi copiarli anche altrove. Per rimetterne uno, ferma `ciak`, poi dal
terminale del container `ciak-db`:

```
gunzip -c /percorso/ciak-AAAA-MM-GG.sql.gz | psql -U supabase_admin -d postgres
```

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

**Non rifare il `.env` con `chiavi.html`**: inventa password nuove per il
database, e con quelle Ciak non entra più nel database che c'è. Una chiave
nuova si aggiunge, sempre.

Il `docker-compose.yaml` del NAS è la copia presa all'installazione: le
immagini si aggiornano da sole, lui no. Ciak riceve solo le chiavi che vi
sono elencate, quindi se il tuo è più vecchio della chiave nuova aggiungi la
riga anche lì, sotto `THEINTRODB_API_KEY`:

```
sudo sed -i 's/^\(\s*\)THEINTRODB_API_KEY: \${THEINTRODB_API_KEY:-}$/&\n\1STEAMGRIDDB_API_KEY: ${STEAMGRIDDB_API_KEY:-}/' docker-compose.yaml
```

Poi si ricrea `ciak` (un riavvio dall'app Docker non rilegge il `.env`): deve
dire «Recreated», non «Running».

```
sudo docker compose up -d ciak
```

Senza la chiave i video tengono la miniatura di YouTube o il fotogramma di
Jellyfin.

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
