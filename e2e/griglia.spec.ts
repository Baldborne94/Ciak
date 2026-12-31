import { test, expect, type Page } from '@playwright/test'
import { mockTmdb, mockSupabase, signIn, E2E_USER } from './support/mocks'
import { movieDetail } from './support/fixtures'
import { idLocale } from '../src/lib/filmLocali'

// La videoteca come parete di locandine, la vista di partenza: la vetrina in
// cima (ciò che stavi guardando, le file), la griglia di tutti i titoli, una
// serie che si apre nella sua finestra, e la scelta fra locandine e righe che
// si ricorda. Gli stessi dati finti della Cineteca (negozio.spec.ts).

const VIDEO = {
  alien: 'FILM/Alien.1979.mp4',
  aliens: 'FILM/Aliens.1986.mp4',
  song: 'FILM/Song.of.the.Sea.2014.mp4',
  shogun1: 'SERIE TV/Shogun.S01E01.mp4',
  shogun2: 'SERIE TV/Shogun.S01E02.mp4',
} as const
type Chiave = keyof typeof VIDEO
// Sopra i 5 MB: sotto, la videoteca li scarta come promo della release.
const peso = (k: Chiave) => 6_000_000 + Object.keys(VIDEO).indexOf(k) * 1000
const nome = (k: Chiave) => VIDEO[k].split('/').pop() as string
const id = (k: Chiave) => idLocale({ name: nome(k), size: peso(k) })

async function mockCartella(page: Page) {
  const file = (Object.keys(VIDEO) as Chiave[]).map((k) => [VIDEO[k], peso(k)] as const)
  await page.addInitScript((file) => {
    ;(window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker = async () => {
      const ciak = await (await navigator.storage.getDirectory()).getDirectoryHandle('Ciak', { create: true })
      for (const [percorso, dimensione] of file) {
        const parti = percorso.split('/')
        let dir = ciak
        for (const p of parti.slice(0, -1)) dir = await dir.getDirectoryHandle(p, { create: true })
        const scrivi = await (await dir.getFileHandle(parti[parti.length - 1], { create: true })).createWritable()
        // I video sono zeri: nessun contenuto, solo il peso.
        await scrivi.truncate(dimensione)
        await scrivi.close()
      }
      return ciak
    }
  }, file)
}

// Il legame di ogni file col suo titolo, come dopo il riconoscimento.
function voce(k: Chiave, tmdb_id: number, titolo: string, altro: Record<string, unknown> = {}) {
  return {
    id: `s-${k}`,
    user_id: E2E_USER.id,
    drive_file_id: id(k),
    nome_file: nome(k),
    tmdb_id,
    media_type: 'movie',
    titolo,
    poster_path: `/poster-${tmdb_id}.jpg`,
    stagione: null,
    episodio: null,
    abbinato_a_mano: false,
    posizione: 0,
    durata: 7000,
    secondi_visti: 0,
    visto_il: null,
    ...altro,
  }
}

// Regista e primi attori, come li manda TMDB coi dettagli.
const persone = (regista: string, ...attori: string[]) => ({
  credits: {
    crew: [{ id: 1, name: regista, job: 'Director', profile_path: null }],
    cast: attori.map((name, i) => ({ id: 10 + i, name, character: '', profile_path: null, order: i })),
  },
})

const DETTAGLI: Record<string, Record<string, unknown>> = {
  'movie-348': movieDetail(348, 'Alien', { release_date: '1979-05-25', genres: [{ id: 27, name: 'Horror' }], ...persone('Ridley Scott', 'Sigourney Weaver', 'Tom Skerritt') }),
  'movie-679': movieDetail(679, 'Aliens', {
    release_date: '1986-07-18',
    genres: [{ id: 28, name: 'Azione' }],
    ...persone('James Cameron', 'Sigourney Weaver', 'Michael Biehn'),
    // Il logo del titolo, come lo manda TMDB con le immagini.
    images: { logos: [{ file_path: '/logo-aliens.png', iso_639_1: 'en', aspect_ratio: 3.2, vote_average: 5 }] },
  }),
  'movie-110416': movieDetail(110416, 'La canzone del mare', { original_title: 'Song of the Sea', release_date: '2014-09-06', genres: [{ id: 35, name: 'Commedia' }], ...persone('Tomm Moore', 'David Rawle') }),
  'tv-126308': {
    ...movieDetail(126308, 'Shōgun', persone('Rachel Kondo', 'Hiroyuki Sanada')),
    name: 'Shōgun',
    original_name: 'Shōgun',
    first_air_date: '2024-02-27',
    genres: [{ id: 18, name: 'Dramma' }],
    seasons: [{ season_number: 1, episode_count: 10, name: 'Stagione 1' }],
    // Dei dieci annunciati ne sono usciti tre: nella cartella ci sono i primi due.
    last_episode_to_air: { season_number: 1, episode_number: 3 },
    number_of_seasons: 1,
  },
}


// I legami dei file coi titoli, per tutti i test (chi vuole vedere cosa si
// salva rimonta il finto Supabase con questi e ne tiene `writes`).
const VOCI = () => [
  voce('alien', 348, 'Alien'),
  voce('aliens', 679, 'Aliens', { posizione: 3000 }),
  voce('song', 110416, 'La canzone del mare'),
  voce('shogun1', 126308, 'Shōgun', { media_type: 'tv', stagione: 1, episodio: 1, visto_il: '2026-09-01T20:00:00Z' }),
  voce('shogun2', 126308, 'Shōgun', { media_type: 'tv', stagione: 1, episodio: 2 }),
]

test.beforeEach(async ({ page }) => {
  await signIn(page)
  await mockTmdb(page, { detailOf: (tipo, n) => DETTAGLI[`${tipo}-${n}`] })
  await mockSupabase(page, { user_streaming: VOCI() })
  await page.route('https://api.theintrodb.org/**', (route) => route.abort())
  await page.route('**/api/sigle*', (route) => route.fulfill({ json: { inizio: null, finale: null } }))
  await page.route('**/api/sottotitoli', (route) => route.fulfill({ json: { candidati: [] } }))
  await mockCartella(page)
})

async function apri(page: Page) {
  await page.goto('/streaming')
  await page.getByRole('button', { name: '📂 Collega la cartella dei film' }).click()
  await expect(page.getByRole('heading', { name: 'La mia videoteca' })).toBeVisible()
}

test('di partenza la videoteca è una parete di locandine, con in cima ciò che stavi guardando', async ({ page }) => {
  await apri(page)
  await expect(page.getByRole('button', { name: '▦ Locandine' })).toHaveAttribute('aria-pressed', 'true')
  const parete = page.getByRole('list', { name: 'Locandine della videoteca' })
  await expect(parete.getByRole('listitem')).toHaveCount(4)
  await expect(parete.getByRole('button', { name: 'Aliens (1986) · Riprendi' })).toBeVisible()
  await expect(parete.getByRole('button', { name: /^Shōgun \(\d{4}\) · Continua S1E2/ })).toBeVisible()

  // In primo piano l'ultimo lasciato a metà; sotto, le file.
  const primo = page.getByRole('region', { name: 'In primo piano' })
  await expect(primo.getByRole('heading', { name: /Aliens|Shōgun/ })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Continua a guardare' })).toBeVisible()
  // Un film dalla parete parte subito.
  await parete.getByRole('button', { name: 'Alien (1979)' }).click()
  await expect(page).toHaveURL(new RegExp(`/streaming/${id('alien')}$`))
})

// Dal NAS: la finestra della serie era un elenco di nomi di file, 331 righe
// uguali per South Park. Ora una serie riconosciuta apre la sua scheda, alla
// stagione e all'episodio da cui continuare, e da lì parte l'episodio.
test('una serie dalla parete apre la sua scheda all’episodio da cui continuare, e da lì parte', async ({ page }) => {
  const episodio = (n: number) => ({ id: n, episode_number: n, season_number: 1, name: `Capitolo ${n}`, overview: '', air_date: '2024-02-27', runtime: 60, vote_average: 0, still_path: null })
  await mockTmdb(page, { detailOf: (tipo, n) => DETTAGLI[`${tipo}-${n}`], season: { episodes: [1, 2, 3].map(episodio) } })
  await apri(page)
  await page.getByRole('list', { name: 'Locandine della videoteca' }).getByRole('button', { name: /^Shōgun/ }).click()
  await expect(page).toHaveURL(/\/title\/tv\/126308\?season=1&episode=2$/)
  // I primi due episodi sono nella cartella, il terzo no.
  await expect(page.getByRole('link', { name: "Guarda l'episodio 1" })).toBeVisible()
  await expect(page.getByRole('link', { name: "Guarda l'episodio 3" })).toHaveCount(0)
  await page.getByRole('link', { name: "Guarda l'episodio 2" }).click()
  await expect(page).toHaveURL(new RegExp(`/streaming/${id('shogun2')}$`))
})

test('da «Continua a guardare» un titolo si toglie col ✕, e le file scorrono con le frecce', async ({ page }) => {
  await apri(page)
  const fila = page.getByRole('region', { name: 'Continua a guardare' })
  const inPrimoPiano = page.getByRole('region', { name: 'In primo piano' })
  // Due titoli in corso: tutti e due nella fila, il più recente anche in primo piano.
  await expect(fila.getByRole('listitem')).toHaveCount(2)
  await inPrimoPiano.getByRole('button', { name: '✕ Togli da Continua a guardare' }).click()
  // Tolto quello in primo piano, esce anche dalla fila, e in primo piano va un altro.
  await expect(fila.getByRole('listitem')).toHaveCount(1)
  await expect(inPrimoPiano.getByRole('heading')).toBeVisible()
  // Niente barra di scorrimento sotto le file.
  const barra = await page.getByRole('list', { name: 'Aggiunti di recente' }).or(page.getByRole('list', { name: 'Il commesso consiglia' })).first().evaluate((el) => getComputedStyle(el).scrollbarWidth)
  expect(barra).toBe('none')
  // Resta tolto: è una scelta del dispositivo, ricordata.
  expect(Object.keys(JSON.parse((await page.evaluate(() => localStorage.getItem('ciak:continua-tolti'))) ?? '{}'))).toHaveLength(1)
})

test('la vetrina è un carosello: logo al posto del titolo, pallini per cambiare, schede con la scena', async ({ page }) => {
  await apri(page)
  const primo = page.getByRole('region', { name: 'In primo piano' })
  // Aliens è l'ultimo lasciato a metà: il suo titolo è il logo di TMDB.
  await expect(primo.getByRole('img', { name: 'Aliens' })).toHaveAttribute('src', /\/w500\/logo-aliens\.png$/)
  await expect(primo.getByRole('link', { name: 'ⓘ Dettagli' })).toHaveAttribute('href', '/title/movie/679')
  // Coi pallini si passa a un altro titolo, e si torna.
  const pallini = primo.getByRole('group', { name: 'Titoli in primo piano' }).getByRole('button')
  expect(await pallini.count()).toBeGreaterThan(1)
  await pallini.nth(1).click()
  await expect(pallini.nth(1)).toHaveAttribute('aria-current', 'true')
  await expect(primo.getByRole('img', { name: 'Aliens' })).toHaveCount(0)
  await pallini.nth(0).click()
  await expect(primo.getByRole('heading', { name: 'Aliens' })).toBeVisible()
  // Nelle file le schede sono orizzontali, con la scena del film.
  const scheda = page.getByRole('region', { name: 'Continua a guardare' }).getByRole('button', { name: 'Aliens (1986) · Riprendi' })
  const misure = await scheda.locator('span').first().boundingBox()
  expect(misure!.width).toBeGreaterThan(misure!.height * 1.5)
  // Il «▶» della scheda fa partire il film.
  await scheda.click()
  await expect(page).toHaveURL(new RegExp(`/streaming/${id('aliens')}$`))
})

test('locandine o righe: la scelta si ricorda; cercando, la vetrina lascia il posto ai risultati', async ({ page }) => {
  await apri(page)
  await page.getByRole('button', { name: '≡ Righe' }).click()
  await expect(page.getByRole('list', { name: 'Video della videoteca' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'In primo piano' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: '≡ Righe' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '▦ Locandine' }).click()
  await page.getByRole('searchbox').fill('song')
  await expect(page.getByRole('region', { name: 'In primo piano' })).toHaveCount(0)
  await expect(page.getByRole('list', { name: 'Locandine della videoteca' }).getByRole('listitem')).toHaveCount(1)
})

test('per genere: la videoteca a file, come la pagina dei film di una piattaforma, e la scelta si ricorda', async ({ page }) => {
  await apri(page)
  await page.getByRole('button', { name: '▤ Generi' }).click()
  // Quattro titoli di quattro generi: nessun genere ne ha abbastanza per una
  // fila sua, e stanno tutti in «Altro». La parete non c'è più.
  const altro = page.getByRole('region', { name: 'Altro' })
  await expect(altro.getByRole('listitem')).toHaveCount(4)
  await expect(page.getByRole('list', { name: 'Locandine della videoteca' })).toHaveCount(0)
  // La vetrina resta in cima.
  await expect(page.getByRole('region', { name: 'In primo piano' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: '▤ Generi' })).toHaveAttribute('aria-pressed', 'true')
  // Scelto un genere dal filtro, si torna alla parete di quel genere.
  await page.getByRole('combobox', { name: 'Filtra per genere' }).selectOption({ label: 'Horror (1)' })
  await expect(page.getByRole('list', { name: 'Locandine della videoteca' }).getByRole('listitem')).toHaveCount(1)
})

test('la testata: le azioni rare stanno nel menu «⋯ Altro»', async ({ page }) => {
  await apri(page)
  await expect(page.getByRole('button', { name: 'Scollega la cartella' })).toBeHidden()
  await page.getByRole('button', { name: '⋯ Altro' }).click()
  await expect(page.getByRole('button', { name: 'Scollega la cartella' })).toBeVisible()
  await expect(page.getByRole('button', { name: '🏠 Server di casa' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Scollega la cartella' })).toBeHidden()
})

test.describe('sul telefono', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const scorreDiLato = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)

  test('né la parete né il lettore scorrono di lato', async ({ page }) => {
    await apri(page)
    expect(await scorreDiLato(page)).toBe(false)
    await page.getByRole('list', { name: 'Locandine della videoteca' }).getByRole('button', { name: 'Alien (1979)' }).click()
    await expect(page).toHaveURL(new RegExp(`/streaming/${id('alien')}$`))
    const lettore = page.url()
    await expect(page.locator('video')).toBeAttached()
    await expect(page.getByTestId('ambilight')).toHaveCount(0)
    expect(await scorreDiLato(page)).toBe(false)
    await page.goto('/settings')
    const scelta = page.getByRole('checkbox', { name: /Attiva l’Ambilight/ })
    await expect(scelta).not.toBeChecked()
    await scelta.check()
    await page.reload()
    await expect(scelta).toBeChecked()
    await page.goto(lettore)
    // L'alone dietro il video sbordava di 8 pixel oltre il margine del telefono.
    await expect(page.getByTestId('ambilight')).toBeAttached()
    expect(await scorreDiLato(page)).toBe(false)
  })
})
