#!/bin/sh
# Avviare in parallelo all'indice, con gli stessi argomenti e un solo
# verificatore per cartella. Evita che le scansioni quotidiane si accodino.
set -eu
[ "$#" -ge 2 ] || exit 2
umask 022
script=$(dirname "$0")/verifica-sigle.mjs
dir=$1/verifiche
mkdir -p "$dir"
exec 8>"${CIAK_LOCK:-$dir/verifica.lock}"
flock -n 8 || exit 0
while true; do
  if nice -n 19 ionice -c 3 node "$script" "$@"; then
    sleep 90
  else
    sleep 300
  fi
done
