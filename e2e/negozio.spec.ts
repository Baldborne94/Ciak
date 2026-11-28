import { test, expect, type Page } from '@playwright/test'
import { mockTmdb, mockSupabase, signIn, E2E_USER } from './support/mocks'
import { movieDetail } from './support/fixtures'
import { idLocale } from '../src/lib/filmLocali'

// Il negozio: la videoteca come un videonoleggio in 3D. Qui si prova ciò che
// solo un browser vero vede: che la sala si disegni, che ci si cammini, e che
// dalla custodia al disco si arrivi davvero al lettore. Scaffali, pianta e
// passi sono logica pura (src/lib/negozio.test.ts).
//
// Ermetico come streaming.spec.ts: la cartella dei film è una cartella vera
// del browser (l'Origin Private File System), TMDB e Supabase sono finti.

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

const DETTAGLI: Record<string, Record<string, unknown>> = {
  'movie-348': movieDetail(348, 'Alien', { release_date: '1979-05-25', genres: [{ id: 27, name: 'Horror' }] }),
  'movie-679': movieDetail(679, 'Aliens', { release_date: '1986-07-18', genres: [{ id: 28, name: 'Azione' }] }),
  'movie-110416': movieDetail(110416, 'La canzone del mare', { release_date: '2014-09-06', genres: [{ id: 35, name: 'Commedia' }] }),
  'tv-126308': {
    ...movieDetail(126308, 'Shōgun'),
    name: 'Shōgun',
    original_name: 'Shōgun',
    first_air_date: '2024-02-27',
    genres: [{ id: 18, name: 'Dramma' }],
    seasons: [{ season_number: 1, episode_count: 10, name: 'Stagione 1' }],
    number_of_seasons: 1,
  },
}

async function entra(page: Page) {
  await page.goto('/streaming')
  await page.getByRole('button', { name: '📂 Collega la cartella dei film' }).click()
  await page.getByRole('link', { name: '🏬 Entra nel negozio' }).click()
  await expect(page).toHaveURL(/\/streaming\/negozio$/)
}

// Dove si è e dove si guarda, letto dalla trasformazione della sala.
const sala = (page: Page) => page.getByTestId('sala').evaluate((el) => (el as HTMLElement).style.transform)

test.beforeEach(async ({ page }) => {
  await signIn(page)
  await mockTmdb(page, { detailOf: (tipo, n) => DETTAGLI[`${tipo}-${n}`] })
  await mockSupabase(page, {
    user_streaming: [
      voce('alien', 348, 'Alien'),
      voce('aliens', 679, 'Aliens', { posizione: 3000 }),
      voce('song', 110416, 'La canzone del mare'),
      voce('shogun1', 126308, 'Shōgun', { media_type: 'tv', stagione: 1, episodio: 1, visto_il: '2026-09-01T20:00:00Z' }),
      voce('shogun2', 126308, 'Shōgun', { media_type: 'tv', stagione: 1, episodio: 2 }),
    ],
  })
  await page.route('https://api.theintrodb.org/**', (route) => route.abort())
  await page.route('**/api/sigle*', (route) => route.fulfill({ json: { inizio: null, finale: null } }))
  await page.route('**/api/sottotitoli', (route) => route.fulfill({ json: { candidati: [] } }))
  await mockCartella(page)
})

test('nel negozio gli scaffali sono per genere: si prende una custodia, la si apre e il disco fa partire il film', async ({ page }) => {
  await entra(page)

  // Un cartello per reparto, col genere principale di ogni titolo.
  for (const reparto of ['Azione', 'Commedia', 'Dramma', 'Horror']) await expect(page.getByRole('heading', { name: reparto, exact: true })).toBeVisible()

  // Le saghe non fanno cartella: ogni film ha la sua custodia.
  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption('Horror')
  await page.getByRole('region', { name: 'Reparto Horror' }).getByRole('button', { name: 'Alien (1979)' }).click()

  const custodia = page.getByRole('dialog', { name: 'Alien' })
  await expect(custodia.getByText('Film · 1979 · Horror')).toBeVisible()
  // Chiusa, il disco non si può ancora prendere.
  await expect(custodia.getByRole('button', { name: '▶ Guarda «Alien»' })).toBeDisabled()
  await custodia.getByRole('button', { name: 'Apri la custodia' }).click()
  await custodia.getByRole('button', { name: '▶ Guarda «Alien»' }).click()

  await expect(page).toHaveURL(new RegExp(`/streaming/${id('alien')}$`))
  await expect(page.getByRole('heading', { name: 'Alien' })).toBeVisible()
})

test('una serie è una custodia sola, e sul disco c’è l’episodio da cui continuare', async ({ page }) => {
  await entra(page)
  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption('Dramma')
  await page.getByRole('region', { name: 'Reparto Dramma' }).getByRole('button', { name: /^Sh.gun/ }).click()

  const custodia = page.getByRole('dialog', { name: /Sh.gun/ })
  await expect(custodia.getByText('Sul disco: S1E2')).toBeVisible()
  await custodia.getByRole('button', { name: 'Apri la custodia' }).click()
  // Aperta la custodia il focus è sul disco: basta Invio.
  await expect(custodia.getByRole('button', { name: /Guarda «Sh.gun» · S1E2/ })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/streaming/${id('shogun2')}$`))
})

test('gli scaffali si riordinano per anno, e un film lasciato a metà si riprende', async ({ page }) => {
  await entra(page)
  await page.getByRole('tab', { name: 'Anno' }).click()
  for (const reparto of ['Anni 2020', 'Anni 2010', "Anni '80", "Anni '70"]) await expect(page.getByRole('heading', { name: reparto, exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Horror', exact: true })).toHaveCount(0)

  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption("Anni '80")
  await page.getByRole('button', { name: 'Aliens (1986)' }).click()
  const custodia = page.getByRole('dialog', { name: 'Aliens' })
  await expect(custodia.getByText('Lasciato a metà')).toBeVisible()
  // Rimessa a posto, si resta nel negozio.
  await custodia.getByRole('button', { name: 'Rimetti sullo scaffale' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/\/streaming\/negozio$/)

  // Il reparto scelto si ricorda tornando nel negozio.
  await page.reload()
  await expect(page.getByRole('tab', { name: 'Anno' })).toHaveAttribute('aria-selected', 'true')
})

test('nel negozio si cammina con la tastiera e ci si guarda intorno trascinando', async ({ page }) => {
  await entra(page)
  await expect(page.getByRole('heading', { name: 'Horror', exact: true })).toBeVisible()
  const allIngresso = await sala(page)

  await page.keyboard.down('KeyW')
  await expect.poll(() => sala(page)).not.toBe(allIngresso)
  await page.keyboard.up('KeyW')
  const dopoIlPasso = await sala(page)
  // Avanti non gira: cambia il posto, non la direzione.
  expect(dopoIlPasso).toContain('rotateY(0rad)')

  // Trascinare gira lo sguardo, e non «clicca» la custodia su cui finisce.
  await page.mouse.move(600, 400)
  await page.mouse.down()
  await page.mouse.move(400, 400, { steps: 5 })
  await page.mouse.up()
  expect(await sala(page)).not.toContain('rotateY(0rad)')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.getByRole('link', { name: '← Esci dal negozio' }).click()
  await expect(page.getByRole('heading', { name: 'La mia videoteca' })).toBeVisible()
})

test('senza una videoteca collegata il negozio dice dove collegarla', async ({ page }) => {
  await page.goto('/streaming/negozio')
  await expect(page.getByText('Il negozio è vuoto')).toBeVisible()
  await expect(page.getByText(/Collega la cartella dei film o il server di casa/)).toBeVisible()
  await page.getByRole('link', { name: '← Esci dal negozio' }).click()
  await expect(page).toHaveURL(/\/streaming$/)
})
