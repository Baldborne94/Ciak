import type { FilmCorsia } from '../corsia/catalogo'

export const profili = {
  Prestazioni: { pixel: 950000, profondita: 2, hd: 0, minimo: 0.65 },
  Bilanciato: { pixel: 2100000, profondita: 3, hd: 4, minimo: 0.72 },
  Ultra: { pixel: 4800000, profondita: 4, hd: 9, minimo: 0.8 },
}
export type Profilo = keyof typeof profili
export const colori = {
  'Nuovi arrivi': '#cf3b28',
  Preferiti: '#b76813',
  'Azione e avventura': '#ab1828',
  Horror: '#59162d',
  Fantascienza: '#4433a5',
  Commedia: '#be5425',
  Animazione: '#007d82',
  Drammatico: '#873941',
  'Thriller e crime': '#344162',
  Cinema: '#23588f',
  Saghe: '#75336c',
  'Serie TV': '#116855',
}
export type Reparto = keyof typeof colori
export const passo = 2.52
export const centro = (i: number) => 2 - i * passo
export const indiceZona = (z: number) => Math.max(0, Math.round((2 - z) / passo))
export type Zona = { nome: Reparto; posti: number[] }
export type Progetto = { zone: Zona[]; profilo: Profilo }
function reparto(f: FilmCorsia): Reparto {
  if (f.cofanetto) return f.cofanetto.tipo === 'Serie' ? 'Serie TV' : 'Saghe'
  const g = f.dati?.genres.join(' ') ?? ''
  const ids = f.dati?.genres.length ? [] : (f.generi ?? [])
  if (/animaz|animation/i.test(g) || ids.includes(16)) return 'Animazione'
  if (/horror/i.test(g) || ids.includes(27)) return 'Horror'
  if (/fantascienza|science fiction/i.test(g) || ids.includes(878)) return 'Fantascienza'
  if (/azione|avventura|action|adventure/i.test(g) || ids.includes(28) || ids.includes(12))
    return 'Azione e avventura'
  if (/commedia|comedy/i.test(g) || ids.includes(35)) return 'Commedia'
  if (/thriller|crime/i.test(g) || ids.includes(53) || ids.includes(80)) return 'Thriller e crime'
  if (/dramm/i.test(g) || ids.includes(18)) return 'Drammatico'
  return 'Cinema'
}
// Gli espositori in ingresso rimandano allo stesso indice della copia in reparto.
export function pianta(
  film: FilmCorsia[] | undefined,
  preferito: (f: FilmCorsia) => boolean,
  aggiunti: Map<string, number>,
) {
  const zone: Zona[] = []
  function aggiungi(nome: Reparto, posti: number[]) {
    for (let i = 0; i < posti.length; i += 120) zone.push({ nome, posti: posti.slice(i, i + 120) })
  }
  if (!film) {
    const demo = Array.from({ length: 120 }, (_, i) => i)
    for (const nome of ['Nuovi arrivi', 'Azione e avventura', 'Fantascienza', 'Horror'] as const)
      aggiungi(
        nome,
        demo.map((i) => (i + Math.floor(i / 24) * 7 + 6 * zone.length) % 24),
      )
    return zone
  }
  const indici = film.map((_, i) => i)
  const copie = (i: number) => film[i].cofanetto?.dischi ?? [film[i]]
  const date = indici.map((i) => copie(i).reduce((max, f) => Math.max(max, aggiunti.get(f.id) || 0), 0))
  if (film.length > 12)
    aggiungi(
      'Nuovi arrivi',
      indici
        .filter((i) => date[i] > 0)
        .sort((a, b) => date[b] - date[a])
        .slice(0, 24),
    )
  aggiungi(
    'Preferiti',
    indici.filter((i) => copie(i).some(preferito)),
  )
  const nomi = film.map(reparto)
  for (const nome of Object.keys(colori) as Reparto[])
    aggiungi(
      nome,
      indici.filter((i) => nomi[i] === nome),
    )
  return zone
}
export function cammino(x: number, z: number, dx: number, dz: number, totale: number) {
  const porta = centro(totale) - 0.9
  const nuovo = Math.min(5.72, Math.max(porta - 2.85, z + dz))
  const varco = nuovo < porta + 0.36
  return {
    x: Math.max(varco ? -0.57 : -0.92, Math.min(varco ? 0.57 : 0.92, x + dx)),
    z: varco && Math.abs(x) > 0.57 ? z : nuovo,
    pagina: 0,
  }
}
// Misuriamo solo fotogrammi consecutivi in movimento, evitando il tempo passato nei menu.
export function regolatore(profilo: Profilo) {
  let scala = 1,
    tempo = 0,
    n = 0
  return (ms: number) => {
    if (ms <= 0 || ms > 1000) {
      tempo = n = 0
      return scala
    }
    tempo += Math.min(ms, 120)
    n++
    if (n >= 32 || (n >= 8 && tempo >= 600)) {
      const media = tempo / n
      scala = Math.min(
        1,
        Math.max(profili[profilo].minimo, scala + (media > 28 ? -0.1 : media < 19 ? 0.05 : 0)),
      )
      tempo = n = 0
    }
    return scala
  }
}

// Prima lo scaffale davanti allo spettatore, poi quelli lungo il corridoio.
export function prossimaZona(
  indice: number,
  totale: number,
  profondita: number,
  attivi: ReadonlyMap<number, unknown>,
) {
  for (let d = 0; d <= profondita; d++) {
    if (indice + d < totale && !attivi.has(indice + d)) return indice + d
    if (indice - d >= 0 && !attivi.has(indice - d)) return indice - d
  }
}
