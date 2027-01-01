import { nomeSaga, raggruppaPerCartella, raggruppaSaghe, unisciSaghe } from '../saghe'
import { posterUrl } from '../tmdb'
import type { Raccolta } from '../raccolte'
import type { Collection } from '../types'
import { capienza, cerca, type FilmCorsia } from './catalogo'

export function stagione(f: FilmCorsia) {
  return f.stagione == null ? 'Senza stagione' : f.stagione === 0 ? 'Speciali' : 'Stagione ' + f.stagione
}

export function cofanetti(
  film: FilmCorsia[],
  saghe: Map<string, Collection | null>,
  liste: Raccolta[],
  anni: Map<string, string | null>,
) {
  const serie = new Map<string, FilmCorsia[]>()
  const singoli = new Map<string, FilmCorsia>()
  for (const f of film) {
    if (f.serie && f.chiave) {
      const gruppo = serie.get(f.chiave) ?? []
      gruppo.push(f)
      serie.set(f.chiave, gruppo)
    } else singoli.set(f.id, f)
  }
  const titoli = [...singoli.values()].map((f) => ({
    id: f.id,
    chiave: f.chiave ?? null,
    anno: anni.get(f.chiave ?? '') ?? f.anno?.toString() ?? null,
  }))
  const raccolte = raggruppaSaghe(titoli, unisciSaghe(saghe, liste))
  const cartelle = raggruppaPerCartella(
    raccolte.sciolti.map((id) => {
      const f = singoli.get(id)!
      return { id, cartella: f.cartella, file: f.file }
    }),
  )
  const risultato = cartelle.sciolti.map((id) => singoli.get(id)!)
  for (const [id, dischi] of serie) {
    dischi.sort(
      (a, b) =>
        (a.stagione ?? Infinity) - (b.stagione ?? Infinity) ||
        (a.numero ?? Infinity) - (b.numero ?? Infinity),
    )
    const n = new Set(dischi.map(stagione)).size
    const primo = dischi[0]
    risultato.push({
      ...primo,
      id,
      titolo: primo.serie!,
      episodio: n === 1 ? stagione(primo) : n + ' stagioni',
      file: dischi.length + ' file',
      cofanetto: { tipo: 'Serie', dischi, selezione: 0 },
    })
  }
  for (const { chiave, ids, saga } of [...raccolte.saghe, ...cartelle.saghe]) {
    const dischi = ids.map((id) => singoli.get(id)!)
    risultato.push({
      ...dischi[0],
      id: chiave,
      titolo: nomeSaga(saga.name),
      poster: posterUrl(saga.posterPath, 'w185') ?? dischi[0].poster,
      episodio: 'SAGA · ' + ids.length,
      file: ids.length + ' file',
      cofanetto: { tipo: 'Saga', dischi, selezione: 0 },
    })
  }
  const ordine = new Intl.Collator('it', { numeric: true })
  return risultato.sort((a, b) => ordine.compare(a.titolo, b.titolo))
}

// La ricerca porta al disco giusto senza nascondere le altre stagioni del cofanetto.
export function cercaCofanetti(scaffale: FilmCorsia[], query: string) {
  if (!query.trim()) return scaffale
  const risultati: FilmCorsia[] = []
  for (const f of scaffale) {
    const c = f.cofanetto
    if (!c) {
      if (cerca([f], query).length) risultati.push(f)
      continue
    }
    const dischi = c.dischi.map((d) => ({ ...d, titolo: f.titolo + ' ' + d.titolo }))
    const [primo] = cerca(dischi, query)
    if (primo) risultati.push({ ...f, cofanetto: { ...c, selezione: dischi.indexOf(primo) } })
  }
  return risultati
}

// Separiamo i reparti nel negozio. Durante la ricerca i risultati restano vicini.
export function reparti(scaffale: FilmCorsia[], ricerca: boolean) {
  const parti: { nome: string; titoli: FilmCorsia[] }[] = []
  function dividi(nome: string, titoli: FilmCorsia[]) {
    if (!titoli.length) return
    const n = Math.ceil(titoli.length / capienza)
    const misura = Math.ceil(titoli.length / n)
    for (let i = 0; i < n; i++)
      parti.push({
        nome: n === 1 ? nome : nome + ' ' + (i + 1),
        titoli: titoli.slice(i * misura, (i + 1) * misura),
      })
  }
  if (ricerca || scaffale.length <= 60) dividi(ricerca ? 'Risultati' : 'Videoteca', scaffale)
  else {
    dividi(
      'Film e saghe',
      scaffale.filter((f) => f.cofanetto?.tipo !== 'Serie'),
    )
    dividi(
      'Serie TV',
      scaffale.filter((f) => f.cofanetto?.tipo === 'Serie'),
    )
  }
  return parti
}
