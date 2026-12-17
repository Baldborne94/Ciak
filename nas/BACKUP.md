# Backup di Ciak

## Controllare le copie

Il servizio `monitor-backup` parte con il nuovo Compose. Ogni 15 minuti, anche
con Ciak chiuso, controlla il file più recente per data nel nome. Ignora i
temporanei, verifica la decompressione gzip, la chiusura del dump e i blocchi
COPY, inclusi utenti, titoli e registro dello schema. Limiti per copia di 64 MiB
compressi e 128 MiB decompressi. Un superamento richiede una verifica manuale.
Il servizio non ha rete, credenziali o permessi per modificare i backup.

Controlla lo stato di salute e i log di `ciak-monitor-backup` nell'app Docker.
Con l'immagine di Ciak che supporta il monitor e il nuovo Compose, chi ha fatto
accesso vede un avviso se la copia manca, supera le 24 ore, risulta danneggiata
o il monitor non risponde da 30 minuti. L'app verifica ogni cinque minuti mentre
è visibile e al ritorno in primo piano. Nessun avviso push o email. Se il NAS è
spento, controlla da un dispositivo esterno. Un controllo positivo non sostituisce
la prova periodica del ripristino.

Se c'è un problema, conserva subito le copie precedenti fuori dal NAS, controlla
lo spazio libero e i log di `ciak-backup`. Prova la più recente in isolamento e
risali alle precedenti se necessario. Non cancellare le copie sospette.

## Installazione esistente

Da un PC con Node 20 o successivo e accesso alla cartella condivisa, dalla radice
del repository, esegui una sola volta (sostituisci NAS con il nome effettivo):

```powershell
node nas/script/prepara-monitor.mjs "\\NAS\docker\ciak"
```

Il comando aggiunge `monitoraggio.yaml` e quattro script. Si ferma in caso di
conflitto. Non modifica il Compose in uso. Se i file sono già stati predisposti,
passa direttamente al controllo. In un terminale **del NAS**, nella cartella
del progetto che contiene `.env` e `docker-compose.yaml`, verifica che
`docker compose ps` mostri i container Ciak attesi. In caso contrario fermati.

```sh
docker compose -f docker-compose.yaml -f monitoraggio.yaml config -q
docker compose -f docker-compose.yaml -f monitoraggio.yaml up -d --no-deps monitor-backup
docker logs --tail 5 ciak-monitor-backup
docker exec ciak-monitor-backup node /script/monitora.mjs --salute
```

Attendi il primo esito. Lo stato atteso è `ok` e il comando di salute deve
terminare con codice zero. L'avvio del solo monitor lascia intatto il progetto
in esecuzione. Dopo aver pubblicato la versione di Ciak con il banner, lontano
dalle 04:00 e senza dump in corso, applica anche la protezione della rotazione
e il collegamento al banner. Questo passaggio riavvia brevemente app e backup.

```sh
docker compose -f docker-compose.yaml -f monitoraggio.yaml up -d --no-deps ciak backup
```

Usa entrambi i file ai successivi aggiornamenti del progetto. Se usi l'interfaccia
Docker di UGREEN e accetta un solo YAML, integra nel progetto esistente il servizio
`monitor-backup`, il volume `stato-backup`, le due aggiunte a `ciak` e il nuovo
`entrypoint` di `backup` indicati nel secondo file. Mantieni i servizi personalizzati.
Per tornare alla configurazione precedente usa solo il Compose originale con
`docker compose -f docker-compose.yaml up -d --no-deps ciak backup` e ferma
`ciak-monitor-backup`. Non eliminare il progetto o i volumi.

## Prova di recupero sul PC

Usa Docker Desktop locale in modalità Linux su Windows (contesto `desktop-linux`)
oppure Docker locale su Linux (contesto `default`). Occorrono Node 20 o successivo,
un dump affidabile generato da Ciak e spazio sufficiente in RAM. Scegli il file
in base all'ultima data utile **prima** dell'incidente.

```powershell
node nas/script/ripristina.mjs "\\NAS\docker\ciak\dati\backup\ciak-AAAA-MM-GG.sql.gz"
```

Il comando legge la copia e crea un PostgreSQL 17.6 vuoto senza rete, porte,
cartelle condivise o credenziali del NAS. Prepara ruoli locali senza login e
importa in una transazione con arresto al primo errore. Verifica il conteggio
di ogni tabella rispetto al dump, gli indici, i vincoli e la versione dello schema.
Confronta la versione con `SCHEMA_RICHIESTO` e valuta se i conteggi sono plausibili.
La prova usa 512 MiB di spazio dati in RAM e rimuove il container anche se fallisce.
Se si interrompe il PC, controlla l'ID stampato e rimuovi esclusivamente il
container di prova corrispondente. Non inviare i file SQL a servizi esterni.

## Recuperare i dati senza sovrascrivere l'originale

1. Conserva una copia separata dello stato attuale del NAS e del backup scelto.
   Se servono modifiche successive alla data del backup, pianifica la riconciliazione
   prima di cambiare il servizio usato dagli utenti.
2. Ripeti il comando con `--conserva` in fondo. Solo dopo tutte le verifiche
   resteranno un nuovo container fermo e un volume locale separato con i dati
   in chiaro. Annota l'ID e proteggi il PC. Non collegare il container alla rete.
3. Per ispezionarlo, sostituisci ID con l'ID completo restituito dal comando.
   Usa lo stesso contesto Docker locale della prova e verifica il nome del
   container e l'assenza di rete prima di avviarlo.

```sh
docker inspect --format '{{.Name}} {{.HostConfig.NetworkMode}}' ID
docker start ID
docker exec ID psql -X -U postgres -c "SELECT max(version) FROM public.schema_version"
docker exec ID psql -X -U postgres -c "SELECT count(*) FROM public.user_titles"
docker stop ID
```

4. Questa è una copia dati isolata. I ruoli minimi della prova non costituiscono
   un'installazione Supabase. Per tornare in servizio prepara un ambiente Ciak
   separato con Supabase compatibile, volumi e porte distinti. Verifica in
   quell'ambiente l'importazione, i ruoli, le policy, gli accessi, il diario e i
   progressi. Applica eventuali migrazioni mancanti solo sulla copia. Durante la
   verifica disabilita attività pianificate e invii esterni. Decidi il passaggio
   solo dopo aver verificato i dati e predisposto il ritorno al sistema originale.
   Lo script non cambia la destinazione dell'app né esegue il passaggio in produzione.
