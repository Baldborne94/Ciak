// L'episodio da proporre in «Riprendi a guardare», dal diario degli episodi:
// quello dopo l'ultimo visto; se dopo non ne resta nessuno, il primo non visto.
// È la regola della videoteca (prossimoDaGuardare): con «il primo buco
// dall'inizio» la Sala proponeva S6E13 a chi era arrivato alla nona stagione,
// e le due schermate dicevano due cose diverse. Gli speciali (stagione 0) non
// contano. `visti` e `ultimo` usano le chiavi di epKey («stagione-episodio»).
export function prossimoEpisodio(
  stagioni: { seasonNumber: number; episodeCount: number }[],
  visti: ReadonlySet<string>,
  ultimo: string | null,
): { season: number; episode: number } | null {
  const ordine: { season: number; episode: number }[] = []
  for (const s of stagioni) {
    if (s.seasonNumber <= 0) continue
    for (let e = 1; e <= s.episodeCount; e++) ordine.push({ season: s.seasonNumber, episode: e })
  }
  const chiave = (x: { season: number; episode: number }) => `${x.season}-${x.episode}`
  const dopo = ultimo ? ordine.findIndex((x) => chiave(x) === ultimo) + 1 : 0
  return ordine.slice(dopo).find((x) => !visti.has(chiave(x))) ?? ordine.find((x) => !visti.has(chiave(x))) ?? null
}

// L'episodio che l'elenco della scheda di una serie segna «Prossimo», come
// sulle piattaforme di streaming: il primo non visto dopo l'ultimo visto,
// anche se sta nella stagione dopo. Una serie mai cominciata non ne ha: lì
// «Prossimo» sul primo episodio non direbbe niente, e sarebbe su ogni serie
// che si apre per curiosità.
//
// «L'ultimo visto» qui è il più avanti nell'ordine della serie, non il più
// recente nel tempo: la scheda sa quali episodi sono spuntati, non quando, e
// «Segna tutta la stagione» li spunta tutti nello stesso istante. Spuntando
// più tardi un episodio saltato, il prossimo non torna indietro. Finita la
// serie con un buco in mezzo, è il buco (la regola di prossimoEpisodio).
export function episodioDaRiprendere(
  stagioni: { seasonNumber: number; episodeCount: number }[],
  visti: ReadonlySet<string>,
): { season: number; episode: number } | null {
  let ultimo: string | null = null
  for (const s of stagioni) {
    if (s.seasonNumber <= 0) continue
    for (let e = 1; e <= s.episodeCount; e++) {
      if (visti.has(`${s.seasonNumber}-${e}`)) ultimo = `${s.seasonNumber}-${e}`
    }
  }
  return ultimo ? prossimoEpisodio(stagioni, visti, ultimo) : null
}
