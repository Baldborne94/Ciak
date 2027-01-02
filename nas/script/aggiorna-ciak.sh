#!/usr/bin/env bash
# Da eseguire sul NAS con Docker Compose v2 e accesso al demone.
set -euo pipefail
umask 077
cd "${1:?Indicare la cartella Compose di Ciak}"
stato=${2:-/var/lib/ciak-aggiorna}
mkdir -p "$stato"
exec 9>"$stato/lock"
flock -n 9 || { echo "Aggiornamento già in corso" >&2; exit 1; }
immagine=ghcr.io/baldborne94/ciak:latest
riserva=ciak-ripristino:precedente
registro="$stato/in-corso"
compose=(docker compose -p ciak -f docker-compose.yaml)
# Riprendere gli stessi override dell'installazione in uso.
shift
if (( $# )); then shift; fi
for file in "$@"; do
  [[ -f "$file" ]] || { echo "Override mancante: $file" >&2; exit 1; }
  compose+=(-f "$file")
done
[[ -f docker-compose.yaml ]] || exit 1
attivo=$(docker ps --filter name=^/ciak-aggiorna$ --format '{{.Names}}')
if [[ -n "$attivo" ]]; then
  echo "Disattivare prima il vecchio aggiornamento automatico" >&2
  exit 1
fi

versione() {
  local risposta
  risposta=$(curl --noproxy '*' -fsS --max-time 4 http://127.0.0.1:8900/versione.json) || return 1
  [[ "$risposta" =~ ^\{\"versione\":\"([0-9a-f]{12})\"\}$ ]] || return 1
  echo "${BASH_REMATCH[1]}"
}

verifica() {
  local successi=0
  for ((i=0;i<20;i++)); do
    if [[ "$(versione)" == "$1" ]] && curl --noproxy '*' -fsS --max-time 4 -o /dev/null http://127.0.0.1:8900/; then
      successi=$((successi+1))
      if (( successi >= 3 )); then return 0; fi
    else
      successi=0
    fi
    sleep 2
  done
  return 1
}

sostituisci() {
  printf 'services:\n  ciak:\n    image: %s\n' "$1" |
    "${compose[@]}" -f - up -d --no-deps --no-build --pull never --force-recreate ciak
}

ripristina() {
  local prima
  prima=$(cat "$registro")
  [[ "$prima" =~ ^[0-9a-f]{12}$ ]] || exit 1
  echo "Ripristino di Ciak $prima" >&2
  if sostituisci "$riserva" && verifica "$prima"; then
    rm -f "$registro"
    echo "Versione precedente ripristinata" >&2
  else
    echo "Ripristino fallito, verificare il container ciak" >&2
  fi
  exit 1
}

# Una sostituzione interrotta non deve far perdere il riferimento funzionante.
if [[ -f "$registro" ]]; then ripristina; fi
prima=$(versione) || { echo "Ciak già irraggiungibile, rilascio sospeso" >&2; exit 1; }
vecchia=$(docker inspect -f '{{.Image}}' ciak)
docker pull "$immagine"
nuova=$(docker image inspect -f '{{.Id}}' "$immagine")
if [[ "$vecchia" == "$nuova" ]]; then echo "Ciak già aggiornato"; exit 0; fi
if [[ -f "$stato/respinta" && "$(cat "$stato/respinta")" == "$nuova" ]]; then
  echo "Revisione già respinta, attendo la successiva" >&2
  exit 1
fi

# Niente socket, rete, chiavi o volumi della produzione nella candidata.
prevista=$(docker run --rm --network none --read-only --memory 256m "$nuova" node verifica-app.mjs)
[[ "$prevista" =~ ^[0-9a-f]{12}$ ]] || exit 1
[[ "$(versione)" == "$prima" && "$(docker inspect -f '{{.Image}}' ciak)" == "$vecchia" ]] || exit 1
docker image tag "$vecchia" "$riserva"
docker image tag "$nuova" ciak-candidata:verificata
echo "$prima" > "$registro.tmp"
mv "$registro.tmp" "$registro"
trap 'trap - INT TERM HUP; ripristina' INT TERM HUP
if sostituisci ciak-candidata:verificata && verifica "$prevista"; then
  trap - INT TERM HUP
  rm -f "$registro" "$stato/respinta"
  echo "Ciak $prevista disponibile"
else
  trap - INT TERM HUP
  echo "$nuova" > "$stato/respinta"
  ripristina
fi
