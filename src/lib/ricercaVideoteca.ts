import { corrispondeRicerca, normalizzaRicerca } from './ricercaLista'
import { sigla, type EpisodioVideoteca, type GruppoSerie, type RigaVideoteca } from './videoteca'

export interface EpisodioTrovato {
  serie: string
  episodio: EpisodioVideoteca
  titolo: string
}

function titoloEpisodio(nome: string) {
  return nome
    .replace(/[._]+/g, ' ')
    .replace(/^.*?\b(?:s\d+\s*e\d+(?:-?e\d+)*|\d+x\d+)\b/i, '')
    .replace(/\s*[[(]?\b(?:\d{3,4}p|blu[- ]?ray|web[- ]?dl|x26[45]|hevc)\b.*$/i, '')
    .replace(/^[\s–-]+|[\s–-]+$/g, '')
}

// Le righe arrivano già filtrate e ordinate. Mantieni l'ordine scelto in ogni sezione.
export function separaRisultati(righe: RigaVideoteca[], serie: Map<string, GruppoSerie>, query: string) {
  const principali: RigaVideoteca[] = []
  const altri: RigaVideoteca[] = []
  const file: RigaVideoteca[] = []
  const episodi: EpisodioTrovato[] = []
  if (!normalizzaRicerca(query)) return { sezioni: [{ nome: '', righe }], episodi }
  for (const r of righe) {
    const gruppo = serie.get(r.id)
    const diretto = corrispondeRicerca(query, [r.nome, ...(r.filmSaga ?? [])])
    const alternativo = !diretto && corrispondeRicerca(query, r.titoli)
    if (diretto) principali.push(r)
    else if (alternativo) altri.push(r)
    else if (!gruppo) file.push(r)
    if (!gruppo) continue

    // Il prefisso del file ripete spesso il nome della serie in ogni stagione.
    for (const e of gruppo.episodi) {
      const titolo = titoloEpisodio(e.nome)
      const codice = sigla(e)
      if (corrispondeRicerca(query, [titolo, codice]) ||
          (!diretto && !alternativo && corrispondeRicerca(query, [e.file]))) {
        episodi.push({ serie: r.nome, episodio: e, titolo: titolo || (codice ? '' : e.nome) })
      }
    }
  }
  const sezioni = [
    { nome: '', righe: principali },
    { nome: 'Titoli originali e inglesi', righe: altri },
    { nome: 'Nomi dei file', righe: file },
  ].filter((s) => s.righe.length)
  return { sezioni, episodi }
}
