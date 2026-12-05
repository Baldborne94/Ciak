// La maratona di una saga o di una raccolta: i film uno dopo l'altro, come gli
// episodi di una serie. Partendo da un film di una saga (dall'elenco o da un
// cofanetto della Cineteca) il lettore riceve la coda dei suoi film, e a film
// finito propone il successivo col conto alla rovescia del «Prossimo
// episodio». Le raccolte di corti (60 Looney Tunes da otto minuti) si
// guardavano tornando all'elenco a ogni film.
//
// La coda viaggia nello stato della navigazione, non si ricalcola nel lettore:
// le saghe le compone l'elenco (TMDB, cartelle, saghe fatte a mano), e il
// lettore non lo carica. Resta anche ricaricando la pagina (sta nella
// cronologia del browser).

export interface FilmInCoda {
  id: string
  titolo: string
  file?: string
}

// Ciò che il lettore legge dallo stato della navigazione.
export interface StatoLettore {
  titolo?: string
  file?: string
  coda?: FilmInCoda[]
}

export function statoPerLettore(film: FilmInCoda, coda: FilmInCoda[] | undefined): StatoLettore {
  return { titolo: film.titolo, file: film.file, ...(coda && coda.length > 1 ? { coda } : {}) }
}

// Il film prima o dopo in coda; null fuori coda, o ai due capi.
export function vicinoInCoda(coda: FilmInCoda[] | null | undefined, id: string, verso: 1 | -1): FilmInCoda | null {
  if (!coda) return null
  const qui = coda.findIndex((f) => f.id === id)
  if (qui < 0) return null
  return coda[qui + verso] ?? null
}

// «3 di 60»: dove si è nella maratona.
export function posizioneInCoda(coda: FilmInCoda[] | null | undefined, id: string): string | null {
  const qui = coda ? coda.findIndex((f) => f.id === id) : -1
  return coda && qui >= 0 ? `${qui + 1} di ${coda.length}` : null
}

// Da dove parte «▶ Guarda di fila»: il film lasciato a metà, se c'è; se no il
// primo non visto dopo l'ultimo visto (chi ha visto i primi venti riparte dal
// ventunesimo, anche se ne ha saltato uno prima); finiti tutti, dal primo.
export function daDoveCominciare(coda: FilmInCoda[], stato: (id: string) => 'nuovo' | 'riprendi' | 'visto'): FilmInCoda | null {
  if (coda.length === 0) return null
  const aMeta = coda.find((f) => stato(f.id) === 'riprendi')
  if (aMeta) return aMeta
  let ultimoVisto = -1
  coda.forEach((f, i) => {
    if (stato(f.id) === 'visto') ultimoVisto = i
  })
  return coda.slice(ultimoVisto + 1).find((f) => stato(f.id) === 'nuovo') ?? coda.find((f) => stato(f.id) !== 'visto') ?? coda[0]
}

// La coda di un cofanetto della Cineteca: i suoi dischi, uno per film (o per
// parte). Una serie ha un disco per stagione: lì gli episodi li propone già
// il lettore, e una coda di stagioni sbaglierebbe strada.
export function codaDiDischi(custodia: { tipo: 'film' | 'serie' | 'cofanetto'; dischi: { videoId: string; titoloLettore: string; file: string }[] }): FilmInCoda[] | undefined {
  if (custodia.tipo !== 'cofanetto' || custodia.dischi.length < 2) return undefined
  return custodia.dischi.map((d) => ({ id: d.videoId, titolo: d.titoloLettore, file: d.file }))
}
