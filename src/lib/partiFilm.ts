// Più file dello stesso film: due copie (un doppione), o le parti di un film
// a episodi (Memories, 1995: «Memories (1995) - 01 - Magnetic Rose.mkv»,
// «- 02 - Stink Bomb», «- 03 - Cannon Fodder»). Tutte e tre si riconoscono
// giustamente come «Memories»: nell'elenco erano tre righe uguali, e nella
// Salute tre doppioni. Qui ciò che li distingue, e quando sono parti.

const senzaEstensione = (nome: string) => nome.replace(/\.[a-z0-9]{2,4}$/i, '')
const SEPARATORE = /[\s.\-_()[\]]/
const pulisci = (s: string) => s.replace(/^[\s.\-_]+|[\s.\-_]+$/g, '').replace(/[._]+/g, ' ').trim()

// Ciò che resta di ogni nome dopo la parte che hanno tutti in comune, tagliata
// a un separatore: «01 - Magnetic Rose», «02 - Stink Bomb». Vuoto per un nome
// che è tutto in comune.
export function distinguiFile(nomi: string[]): string[] {
  const basi = nomi.map(senzaEstensione)
  if (basi.length < 2) return basi.map(() => '')
  let n = 0
  while (basi.every((b) => n < b.length && b[n] === basi[0][n])) n++
  // Non a metà di una parola o di un numero: «Memories (1995) - 0» torna a «- ».
  const aMeta = basi.some((b) => n < b.length && !SEPARATORE.test(b[n])) && n > 0 && !SEPARATORE.test(basi[0][n - 1])
  if (aMeta) while (n > 0 && !SEPARATORE.test(basi[0][n - 1])) n--
  return basi.map((b) => pulisci(b.slice(n)))
}

// Il numero della parte all'inizio di ciò che distingue: «01 - …», «Parte 2»,
// «CD1», «pt. 3», «Disco 2».
const PARTE = /^(?:(?:parte?|part|pt\.?|cd|dis[ck]o?)\s*)?(\d{1,2})(?!\d)/i

// Sono parti di un'opera, non copie: ognuna ha un numero, e i numeri sono diversi.
export function sonoParti(nomi: string[]): boolean {
  const resti = distinguiFile(nomi)
  const numeri = resti.map((r) => PARTE.exec(r)?.[1])
  return nomi.length > 1 && numeri.every((x) => x !== undefined) && new Set(numeri.map(Number)).size === numeri.length
}
