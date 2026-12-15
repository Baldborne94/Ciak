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

// `altri`: file in più per un test solo, col loro peso.
async function mockCartella(page: Page, altri: (readonly [string, number])[] = []) {
  const file = [...(Object.keys(VIDEO) as Chiave[]).map((k) => [VIDEO[k], peso(k)] as const), ...altri]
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
  'movie-348': movieDetail(348, 'Alien', {
    release_date: '1979-05-25',
    genres: [{ id: 27, name: 'Horror' }],
    ...persone('Ridley Scott', 'Sigourney Weaver', 'Tom Skerritt'),
    videos: { results: [{ site: 'YouTube', type: 'Trailer', key: 'trailer-alien', official: true, iso_639_1: 'it' }] },
  }),
  'movie-679': movieDetail(679, 'Aliens', { release_date: '1986-07-18', genres: [{ id: 28, name: 'Azione' }], ...persone('James Cameron', 'Sigourney Weaver', 'Michael Biehn') }),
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

async function entra(page: Page) {
  await page.goto('/streaming')
  await page.getByRole('button', { name: '📂 Collega la cartella dei film' }).click()
  await page.getByRole('navigation', { name: 'Vista della videoteca' }).getByRole('link', { name: '🎞️ Cineteca' }).click()
  await expect(page).toHaveURL(/\/streaming\/cineteca$/)
}

// Le custodie sugli scaffali dei reparti. Un titolo lasciato a metà sta anche
// sull'espositore «Continua a guardare» all'ingresso: cercato in tutta la sala
// sarebbe due volte.
const scaffali = (page: Page) => page.getByRole('region', { name: /^Reparto / })

// Dove si è e dove si guarda, letto dalla trasformazione della sala.
const sala = (page: Page) => page.getByTestId('sala').evaluate((el) => (el as HTMLElement).style.transform)
// Lo stesso senza la prospettiva (il `translateZ` in testa), che segue
// l'altezza della sala: una riga di stato che compare o sparisce in cima la
// cambia, e il punto in cui si è resta lo stesso.
const dove = async (page: Page) => (await sala(page)).replace(/^translateZ\([^)]*\) /, '')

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

test('nel negozio gli scaffali sono per genere: si prende una custodia, la si apre e il disco fa partire il film', async ({ page }) => {
  await page.clock.install()
  await entra(page)

  // Un cartello per reparto, col genere principale di ogni titolo.
  for (const reparto of ['Azione', 'Commedia', 'Dramma', 'Horror']) await expect(page.getByRole('heading', { name: reparto, exact: true })).toBeVisible()

  // Le saghe non fanno cartella: ogni film ha la sua custodia.
  // «Vai al reparto» li raccoglie per corsia: lo stesso genere c'è anche fra le serie.
  const corsie = await page.getByRole('combobox', { name: 'Vai al reparto' }).locator('optgroup').evaluateAll((gruppi) => gruppi.map((g) => g.getAttribute('label')))
  expect(corsie).toEqual(['Film', 'Serie TV'])
  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption('Film › Horror')
  await page.getByRole('region', { name: 'Reparto Horror' }).getByRole('button', { name: 'Alien (1979)' }).click()

  const custodia = page.getByRole('dialog', { name: 'Alien' })
  await expect(custodia.getByText('Film · 1979 · Horror')).toBeVisible()
  await expect(custodia.getByText('Regia di Ridley Scott')).toBeVisible()
  // Chiusa, il disco non si può ancora prendere.
  await expect(custodia.getByRole('button', { name: '▶ Guarda «Alien»' })).toBeDisabled()
  await custodia.getByRole('button', { name: 'Apri la custodia' }).click()
  // Lo schermo intero, segnato quando cambia: il «film» finto della cartella
  // non è un video vero, e il lettore, giustamente, ne esce per dirlo.
  await page.evaluate(() => {
    const w = window as unknown as { schermoIntero: string[] }
    w.schermoIntero = []
    document.addEventListener('fullscreenchange', () => w.schermoIntero.push(document.fullscreenElement === document.documentElement ? `dentro ${location.pathname}` : 'fuori'))
  })
  const guarda = custodia.getByRole('button', { name: '▶ Guarda «Alien»' })
  await guarda.click({ trial: true })
  // Fermiamo il tempo prima del clic, che resta un gesto reale per lo schermo
  // intero. Con l'orologio fermo Playwright non può attendere i fotogrammi
  // necessari a un clic sul locator, quindi usiamo le coordinate del pulsante.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  const pulsante = (await guarda.boundingBox())!
  await page.mouse.click(pulsante.x + pulsante.width / 2, pulsante.y + pulsante.height / 2)

  // Il disco va in sala: la porta in fondo dice «In proiezione», il
  // cartellone sopra lo schermo il titolo, e scorre il conto alla rovescia.
  // Dal clic passano anche i 650 ms in cui il disco esce dalla custodia.
  // Campioniamo appena dentro ciascuna fase, lontano dai confini dei timer.
  const caricaDvd = 3_200
  const primoNumero = 5_900
  await page.clock.runFor(caricaDvd)
  await expect(page.getByRole('status').filter({ hasText: 'In sala: Alien' })).toBeAttached()
  await expect(page.locator('[data-sala-cinema]')).toContainText('Stasera in sala')
  await expect(page.locator('[data-sala-cinema]')).toContainText('Alien')
  // Prima il disco va nel lettore DVD sotto lo schermo.
  await expect(page.locator('[data-lettore-dvd="carica"] [data-disco]')).toBeAttached()
  // Ogni cifra dura solo 400 ms. Facciamo avanzare il copione un numero per
  // volta, così il runner non può arrivare quando il 3 è già scomparso.
  await page.clock.runFor(primoNumero - caricaDvd)
  await expect(page.locator('[data-lettore-dvd]')).toHaveAttribute('data-lettore-dvd', 'acceso')
  const conto = page.locator('[data-conto]')
  await expect(conto).toHaveText('3')
  const passoConto = 400
  await page.clock.runFor(passoConto)
  await expect(conto).toHaveText('2')
  await page.clock.runFor(passoConto)
  await expect(conto).toHaveText('1')
  // Poi lo schermo si allarga, ed è il lettore: già a schermo intero, chiesto
  // entrando in sala, al buio (dopo cinque secondi dal clic il browser non lo
  // concederebbe più; chiesto al clic, la sala si ridisegnava mentre ci si girava).
  await page.clock.resume()
  await expect(page).toHaveURL(new RegExp(`/streaming/${id('alien')}$`), { timeout: 12_000 })
  await expect(page.getByRole('heading', { name: 'Alien' })).toBeAttached()
  // Entrato al clic, ancora nella cineteca, e da lì fino al lettore.
  const schermoIntero = await page.evaluate(() => (window as unknown as { schermoIntero: string[] }).schermoIntero)
  expect(schermoIntero[0]).toBe('dentro /streaming/cineteca')
})

test('finito il film si torna alla cineteca, davanti allo scaffale da cui si era preso il disco e con la stessa ricerca', async ({ page }) => {
  await entra(page)
  await page.getByRole('searchbox', { name: 'Cerca nella cineteca' }).fill('weaver')
  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption('Film › Horror')
  const alloScaffale = await dove(page)
  await page.getByRole('region', { name: 'Reparto Horror' }).getByRole('button', { name: 'Alien (1979)' }).click()
  const custodia = page.getByRole('dialog', { name: 'Alien' })
  await custodia.getByRole('button', { name: 'Apri la custodia' }).click()
  await custodia.getByRole('button', { name: '▶ Guarda «Alien»' }).click()
  await expect(page).toHaveURL(new RegExp(`/streaming/${id('alien')}$`), { timeout: 12_000 })

  await page.getByRole('link', { name: '← Torna alla cineteca' }).click()
  await expect(page).toHaveURL(/\/streaming\/cineteca$/)
  await expect(page.getByRole('searchbox', { name: 'Cerca nella cineteca' })).toHaveValue('weaver')
  await expect.poll(() => dove(page)).toBe(alloScaffale)

  // Il ritorno vale una volta: rientrando dall'elenco si riparte dall'ingresso.
  await page.getByRole('link', { name: '☰ Elenco' }).click()
  await page.getByRole('navigation', { name: 'Vista della videoteca' }).getByRole('link', { name: '🎞️ Cineteca' }).click()
  await expect(page.getByRole('searchbox', { name: 'Cerca nella cineteca' })).toHaveValue('')
  await expect.poll(() => dove(page)).not.toBe(alloScaffale)
})

test('la custodia presa si gira: sul retro la trama e i dati del film, come su un Blu-ray', async ({ page }) => {
  await entra(page)
  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption('Film › Horror')
  await scaffali(page).getByRole('button', { name: 'Alien (1979)' }).click()
  const custodia = page.getByRole('dialog', { name: 'Alien' })
  await custodia.getByRole('button', { name: '↻ Gira la custodia' }).click()
  const retro = custodia.getByRole('region', { name: 'Retro della custodia' })
  await expect(retro).toContainText('Trama di Alien.')
  await expect(retro).toContainText('Una tagline')
  await expect(retro).toContainText('118 min')
  await expect(retro).toContainText('Regia di Ridley Scott')
  // Il trailer si guarda sul retro, al posto del fotogramma (YouTube è finto: il test resta ermetico).
  await page.route('https://www.youtube.com/**', (route) => route.fulfill({ body: '<html></html>', contentType: 'text/html' }))
  // Dentro la custodia girata in 3D Playwright non lo trova mai «fermo», ma il
  // clic gli arriva (è lui sotto il puntatore): lo si fa dall'elemento, come
  // per la pianta del negozio.
  await retro.getByRole('button', { name: '▶ Trailer' }).evaluate((b) => (b as HTMLButtonElement).click())
  await expect(custodia.getByTitle('Trailer di Alien')).toHaveAttribute('src', /youtube\.com\/embed\/trailer-alien/)
  await expect(retro.getByTitle('Trailer di Alien')).toBeVisible()
  // La custodia è grande quanto lo schermo, senza finestra intorno, ma ci sta
  // tutta: coi due pulsanti sotto.
  await page.waitForTimeout(800)
  const schermo = page.viewportSize()!
  const dove = (await retro.boundingBox())!
  expect(dove.y).toBeGreaterThanOrEqual(0)
  expect(dove.y + dove.height).toBeLessThanOrEqual(schermo.height)
  expect(dove.height).toBeGreaterThan(schermo.height * 0.6)
  const rimetti = (await custodia.getByRole('button', { name: 'Rimetti sullo scaffale' }).boundingBox())!
  expect(rimetti.y + rimetti.height).toBeLessThanOrEqual(schermo.height)
  // Rigirata, si apre e il disco c'è.
  await custodia.getByRole('button', { name: '↺ Torna alla copertina' }).click()
  await custodia.getByRole('button', { name: 'Apri la custodia' }).click()
  await expect(custodia.getByRole('button', { name: '▶ Guarda «Alien»' })).toBeEnabled()
})

test('una serie è una custodia sola, e sul disco c’è l’episodio da cui continuare', async ({ page }) => {
  await entra(page)
  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption('Serie TV › Dramma')
  await page.getByRole('region', { name: 'Reparto Dramma' }).getByRole('button', { name: /^Sh.gun/ }).click()

  const custodia = page.getByRole('dialog', { name: /Sh.gun/ })
  await expect(custodia.getByText('Sul disco: S1E2')).toBeVisible()
  // Il terzo episodio è uscito ma nella cartella non c'è; gli altri sette non sono ancora usciti.
  await expect(custodia.getByRole('list', { name: 'Episodi mancanti' })).toHaveText(/Stagione 1: manca l'ep\. 3$/)
  await custodia.getByRole('button', { name: 'Apri la custodia' }).click()
  // Aperta la custodia il focus è sul disco: basta Invio.
  await expect(custodia.getByRole('button', { name: /Guarda «Sh.gun» · S1E2/ })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/streaming/${id('shogun2')}$`), { timeout: 10_000 })
})

test('gli scaffali si riordinano per anno, e un film lasciato a metà si riprende', async ({ page }) => {
  await entra(page)
  await page.getByRole('tab', { name: 'Anno' }).click()
  for (const reparto of ['Anni 2020', 'Anni 2010', "Anni '80", "Anni '70"]) await expect(page.getByRole('heading', { name: reparto, exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Horror', exact: true })).toHaveCount(0)

  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption("Film › Anni '80")
  await scaffali(page).getByRole('button', { name: 'Aliens (1986)' }).click()
  const custodia = page.getByRole('dialog', { name: 'Aliens' })
  await expect(custodia.getByText('Lasciato a metà')).toBeVisible()
  // Rimessa a posto, si resta nel negozio.
  await custodia.getByRole('button', { name: 'Rimetti sullo scaffale' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/\/streaming\/cineteca$/)

  // Il reparto scelto si ricorda tornando nel negozio.
  await page.reload()
  await expect(page.getByRole('tab', { name: 'Anno' })).toHaveAttribute('aria-selected', 'true')
})

test('le serie si separano dai film scegliendo cosa mostrare, e la scelta si ricorda', async ({ page }) => {
  await entra(page)
  const mostra = page.getByRole('combobox', { name: 'Mostra' })
  // Le schede della videoteca, con quante custodie: una serie è una sola.
  await expect(mostra.locator('option')).toHaveText(['Tutto (4)', 'Film (3)', 'Serie TV (1)'])

  await mostra.selectOption('Serie TV')
  await expect(page.getByRole('heading', { name: 'Dramma', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Horror', exact: true })).toHaveCount(0)
  await expect(scaffali(page).getByRole('button', { name: /^Sh.gun/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Alien (1979)' })).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Mostra' })).toHaveValue('Serie TV')
  await page.getByRole('combobox', { name: 'Mostra' }).selectOption('Film')
  await expect(page.getByRole('button', { name: 'Alien (1979)' })).toBeVisible()
  await expect(scaffali(page).getByRole('button', { name: /^Sh.gun/ })).toHaveCount(0)
})

test('gli scaffali per attore e per regista, coi nomi presi dal catalogo', async ({ page }) => {
  await entra(page)
  // Per attore: chi ha almeno due titoli ha il suo scaffale, gli altri stanno insieme.
  await page.getByRole('tab', { name: 'Attore' }).click()
  const weaver = page.getByRole('region', { name: 'Reparto Sigourney Weaver' })
  await expect(weaver.getByRole('button', { name: 'Alien (1979)' })).toBeVisible()
  await expect(weaver.getByRole('button', { name: 'Aliens (1986)' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Reparto Altri attori' }).getByRole('button', { name: /^Sh.gun/ })).toBeVisible()

  // Per regista nessuno ha due titoli: tutti fra gli altri, e la custodia dice chi è.
  await page.getByRole('tab', { name: 'Regista' }).click()
  // Uno per corsia: fra i film e fra le serie.
  await expect(page.getByRole('heading', { name: 'Altri registi', exact: true })).toHaveCount(2)
  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption('Film › Altri registi')
  await scaffali(page).getByRole('button', { name: 'Aliens (1986)' }).click()
  await expect(page.getByRole('dialog', { name: 'Aliens' }).getByText('Regia di James Cameron')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Aliens' }).getByText('Con Sigourney Weaver, Michael Biehn')).toBeVisible()
})

test('nel negozio si cerca per titolo, regista o attore: sugli scaffali resta ciò che risponde', async ({ page }) => {
  await entra(page)
  const cerca = page.getByRole('searchbox', { name: 'Cerca nella cineteca' })
  await cerca.fill('weaver')
  await expect(page.getByRole('button', { name: 'Alien (1979)' })).toBeVisible()
  await expect(scaffali(page).getByRole('button', { name: 'Aliens (1986)' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Song of the Sea/ })).toHaveCount(0)

  // La videoteca mostra il titolo originale: cercando quello italiano lo si trova lo stesso.
  await cerca.fill('canzone del mare')
  await expect(page.getByRole('button', { name: /^Song of the Sea/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Alien (1979)' })).toHaveCount(0)

  // Scrivendo nel campo le lettere sono lettere: W, A, S, D non fanno camminare.
  const ferma = await dove(page)
  await cerca.fill('')
  await cerca.pressSequentially('wasd')
  // Ogni lettera cambia gli scaffali e riporta la vista all'ingresso: si
  // aspetta che si assesti, invece di leggerla a metà (col browser carico il
  // test falliva ogni tanto per questo, non per un passo). Il punto in cui si
  // è, senza la prospettiva: quella segue l'altezza della sala, che cambia
  // quando compare la riga «nessun titolo».
  await expect.poll(() => dove(page)).toBe(ferma)
  await expect(page.getByText('Nessun titolo corrisponde a «wasd»: gli scaffali sono vuoti.')).toBeVisible()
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

  await page.getByRole('link', { name: '☰ Elenco' }).click()
  await expect(page.getByRole('heading', { name: 'La mia videoteca' })).toBeVisible()
})

test('la videoteca si riapre nella vista dell’ultima volta: elenco o cineteca', async ({ page }) => {
  await entra(page)
  // Scelta la cineteca, il menu «Streaming» riporta lì.
  await page.goto('/streaming')
  await expect(page).toHaveURL(/\/streaming\/cineteca$/)
  // Tornati all'elenco, si resta nell'elenco.
  await page.getByRole('link', { name: '☰ Elenco' }).click()
  await expect(page.getByRole('heading', { name: 'La mia videoteca' })).toBeVisible()
  await page.goto('/streaming')
  await expect(page.getByRole('navigation', { name: 'Vista della videoteca' }).getByText('☰ Elenco')).toHaveAttribute('aria-current', 'page')
  await expect(page).toHaveURL(/\/streaming$/)
})

test('un clic nella sala cattura il mouse: lo sguardo lo segue, e si prende la custodia davanti al mirino', async ({ page }) => {
  await page.clock.install()
  await entra(page)
  const scena = page.getByTestId('sala')
  const salaInterattiva = scena.locator('..')
  await expect(salaInterattiva).toBeVisible()
  const ingresso = await dove(page)
  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption('Film › Horror')
  await expect.poll(() => dove(page)).not.toBe(ingresso)
  const alien = page.getByRole('button', { name: 'Alien (1979)' })

  // Un clic sul pavimento, non su una custodia: il puntatore è catturato.
  const pavimento = await salaInterattiva.evaluate((el) => ({
    x: el.clientWidth / 2,
    y: el.clientHeight - 60,
  }))
  await salaInterattiva.click({ position: pavimento })
  await expect.poll(() => salaInterattiva.evaluate((el) => document.pointerLockElement === el)).toBe(true)
  await expect(page.getByText(/Esc libera il mouse/)).toBeVisible()

  // La cattura è già avvenuta davvero. Da qui controlliamo i fotogrammi
  // della mira, così un runner lento non riduce il numero di passi eseguiti.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  const orientamento = () => scena.evaluate((el) =>
    el.style.transform.match(/rotateX\([^)]+\) rotateY\([^)]+\)/)?.[0],
  )
  const prima = await orientamento()
  // Le righe di stato sopra la sala possono cambiare mentre il catalogo si
  // carica. Misura il centro attuale del mirino e la custodia nello stesso
  // passo. Il browser continua a decidere quale custodia c'è sotto il mirino.
  const miraOPrendi = () => alien.evaluate((custodia) => {
    const catturata = document.pointerLockElement
    if (!catturata) return 'puntatore libero'
    const sala = catturata.getBoundingClientRect()
    const bersaglio = custodia.getBoundingClientRect()
    const centroX = sala.left + sala.width / 2
    const centroY = sala.top + sala.height / 2
    const dx = bersaglio.left + bersaglio.width / 2 - centroX
    const dy = bersaglio.top + bersaglio.height / 2 - centroY
    // Il clic può prendere la custodia in qualunque punto della copertina
    // raggiunto dal mirino. Il centro della copertina serve a guidare il mouse.
    const sotto = document.elementFromPoint(centroX, centroY)?.closest('[data-custodia]')
    if (custodia.getAttribute('data-mirata') === '' && sotto === custodia) {
      const titolo = catturata.querySelector('[role="status"]')
      if (titolo?.textContent?.trim() !== 'Alien' || !titolo.checkVisibility({ visibilityProperty: true })) {
        return 'titolo del mirino ancora assente'
      }
      // Prendi la custodia mentre il mirino è ancora sopra. Un nuovo evento
      // del browser fra due chiamate Playwright può spostare di nuovo la mira.
      catturata.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      return 'clic sulla sala con Alien nel mirino'
    }
    const passo = (distanza: number) => Math.round(Math.max(-60, Math.min(60, distanza / 2)))

    // In Chromium headless, mouse.move resta appeso col puntatore catturato.
    // Invia passi di mouse alla sala e aspetta che applichi il movimento e
    // aggiorni il mirino prima di misurare di nuovo.
    catturata.dispatchEvent(new MouseEvent('mousemove', {
      bubbles: true,
      movementX: passo(dx),
      movementY: passo(dy),
    }))
    return `mira in movimento (${Math.round(dx)}, ${Math.round(dy)} px), sotto: ${sotto?.getAttribute('title') ?? 'nessuna custodia'}`
  })
  const clicRiuscito = 'clic sulla sala con Alien nel mirino'
  let esito = await miraOPrendi()
  for (let passo = 0; passo < 40 && esito !== clicRiuscito; passo++) {
    await page.clock.runFor(32)
    esito = await miraOPrendi()
  }
  expect(esito).toBe(clicRiuscito)
  await page.clock.resume()
  expect(await orientamento()).not.toBe(prima)
  await expect(page.getByRole('dialog', { name: 'Alien' })).toBeVisible()
  // Con la custodia in mano il puntatore è di nuovo libero, per aprirla.
  await expect.poll(() => page.evaluate(() => document.pointerLockElement)).toBeNull()
})

test('i film di una saga stanno in un cofanetto, con un disco per film', async ({ page }) => {
  // Alien e Aliens, su TMDB, sono della stessa saga.
  const saga = { belongs_to_collection: { id: 8091, name: 'Alien Collection', poster_path: '/alien-saga.jpg' } }
  await mockTmdb(page, { detailOf: (tipo, n) => ({ ...DETTAGLI[`${tipo}-${n}`], ...(n === 348 || n === 679 ? saga : {}) }) })
  await entra(page)

  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption('Film › Horror')
  // Una custodia sola: Alien e Aliens non sono più sciolti.
  await expect(page.getByRole('button', { name: 'Alien (1979)' })).toHaveCount(0)
  await expect(scaffali(page).getByRole('button', { name: 'Aliens (1986)' })).toHaveCount(0)
  await scaffali(page).getByRole('button', { name: 'Alien (cofanetto, 2 film)' }).click()

  const cofanetto = page.getByRole('dialog', { name: 'Alien' })
  await expect(cofanetto.getByText('Cofanetto · 2 film · 1979–1986', { exact: false })).toBeVisible()
  await cofanetto.getByRole('button', { name: 'Apri la custodia' }).click()
  // Il primo film non ancora visto ha il focus. Il primo clic su un disco lo
  // sceglie e accanto dice di cosa parla; il secondo lo guarda, e Aliens si
  // riprende da dove si era lasciato.
  await expect(cofanetto.getByRole('button', { name: 'Scegli il disco «Alien»' })).toBeFocused()
  await cofanetto.getByRole('button', { name: 'Scegli il disco «Aliens»' }).click()
  await expect(cofanetto.getByRole('region', { name: 'Disco 2: Aliens' })).toBeVisible()
  await expect(page).toHaveURL(/\/streaming\/cineteca/)
  await cofanetto.getByRole('button', { name: '▶ Riprendi «Aliens»' }).click()
  await expect(page).toHaveURL(new RegExp(`/streaming/${id('aliens')}$`), { timeout: 10_000 })
})

test('un cofanetto si guarda di fila anche dalla cineteca: parte dal film a metà, con la coda della saga', async ({ page }) => {
  const saga = { belongs_to_collection: { id: 8091, name: 'Alien Collection', poster_path: '/alien-saga.jpg' } }
  await mockTmdb(page, { detailOf: (tipo, n) => ({ ...DETTAGLI[`${tipo}-${n}`], ...(n === 348 || n === 679 ? saga : {}) }) })
  await entra(page)

  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption('Film › Horror')
  await scaffali(page).getByRole('button', { name: 'Alien (cofanetto, 2 film)' }).click()
  // Senza aprirla né scegliere un disco: Aliens è a metà, e si riparte da lì.
  await page.getByRole('dialog', { name: 'Alien' }).getByRole('button', { name: '▶ Guarda di fila' }).click()
  await expect(page).toHaveURL(new RegExp(`/streaming/${id('aliens')}$`), { timeout: 10_000 })
  // Il lettore ha la coda del cofanetto: prima di Aliens c'è Alien.
  await expect(page.getByRole('button', { name: 'Film precedente: Alien' })).toBeVisible()
})

test('un film in più parti (Memories) è una custodia sola, con un disco per parte', async ({ page }) => {
  const parti = ['01 - Magnetic Rose', '02 - Stink Bomb', '03 - Cannon Fodder'].map((p, i) => ({ nome: `Memories (1995) - ${p}.mp4`, peso: 7_000_000 + i }))
  const idParte = (i: number) => idLocale({ name: parti[i].nome, size: parti[i].peso })
  await mockSupabase(page, {
    user_streaming: [...VOCI(), ...parti.map((p, i) => ({ ...voce('alien', 42994, 'Memories'), id: `s-memories-${i}`, drive_file_id: idParte(i), nome_file: p.nome }))],
  })
  await mockCartella(page, parti.map((p) => [`ANIME/Memories (1995)/${p.nome}`, p.peso] as const))
  await entra(page)

  // Sullo scaffale una custodia, non tre uguali. (Il catalogo di prova lo
  // chiama «Titolo 42994».)
  await page.getByLabel('Cerca nella cineteca').fill('42994')
  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption({ index: 1 })
  await expect(scaffali(page).getByRole('button', { name: /42994/ })).toHaveCount(1)
  await scaffali(page).getByRole('button', { name: 'Titolo 42994 (film in 3 parti)' }).click()

  const custodia = page.getByRole('dialog', { name: 'Titolo 42994' })
  await expect(custodia.getByText('Film in 3 parti', { exact: false })).toBeVisible()
  await expect(custodia.getByRole('list', { name: 'Parti del film' }).getByRole('button')).toHaveText(['Parte 1 · Magnetic Rose', 'Parte 2 · Stink Bomb', 'Parte 3 · Cannon Fodder'])
  await custodia.getByRole('button', { name: 'Apri la custodia' }).click()
  // Il primo clic sceglie la parte, il secondo la guarda: parte il suo file.
  await custodia.getByRole('button', { name: /Scegli il disco «.* · 02 - Stink Bomb»/ }).click()
  await expect(custodia.getByRole('button', { name: '▶ Guarda questa parte' })).toBeVisible()
  await custodia.getByRole('button', { name: /▶ Guarda «.* · 02 - Stink Bomb»/ }).click()
  await expect(page).toHaveURL(new RegExp(`/streaming/${idParte(1)}$`), { timeout: 10_000 })
})

test('presa dallo scaffale ne lascia vuoto il posto, e rimessa a posto ci torna', async ({ page }) => {
  await entra(page)
  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption('Film › Horror')
  const sulloScaffale = scaffali(page).getByRole('button', { name: 'Alien (1979)' })
  await sulloScaffale.click()
  const custodia = page.getByRole('dialog', { name: 'Alien' })
  // In mano: sullo scaffale il suo posto è vuoto.
  await expect(sulloScaffale).toBeHidden()
  await custodia.getByRole('button', { name: 'Apri la custodia' }).click()
  await custodia.getByRole('button', { name: '▭ Chiudi la custodia' }).click()
  await expect(custodia.getByRole('button', { name: 'Apri la custodia' })).toBeEnabled()
  await custodia.getByRole('button', { name: 'Rimetti sullo scaffale' }).click()
  // Posata al suo posto: la custodia in mano non c'è più, quella sullo scaffale sì.
  await expect(custodia).toHaveCount(0)
  await expect(sulloScaffale).toBeVisible()
})

test('aperta, la custodia girata prima si richiude e poi si gira: sul retro la trama', async ({ page }) => {
  await entra(page)
  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption('Film › Horror')
  await scaffali(page).getByRole('button', { name: 'Alien (1979)' }).click()
  const custodia = page.getByRole('dialog', { name: 'Alien' })
  await custodia.getByRole('button', { name: 'Apri la custodia' }).click()
  await expect(custodia.getByRole('button', { name: '▶ Guarda «Alien»' })).toBeEnabled()
  await custodia.getByRole('button', { name: '↻ Gira la custodia' }).click()
  // Il coperchio si chiude (il disco non si prende più), poi si gira.
  await expect(custodia.getByRole('button', { name: '▶ Guarda «Alien»' })).toBeDisabled()
  await expect(custodia.getByRole('region', { name: 'Retro della custodia' })).toBeVisible()
  await expect(custodia.getByRole('button', { name: '↺ Torna alla copertina' })).toBeEnabled()
})

test('un cofanetto di una saga incompleta mostra il disco che manca, e lo mette in «Da vedere»', async ({ page }) => {
  const saga = { belongs_to_collection: { id: 8091, name: 'Alien Collection', poster_path: '/alien-saga.jpg' } }
  await mockTmdb(page, {
    detailOf: (tipo, n) => ({ ...DETTAGLI[`${tipo}-${n}`], ...(n === 348 || n === 679 ? saga : {}) }),
    collection: {
      id: 8091,
      name: 'Alien Collection',
      parts: [
        { id: 348, title: 'Alien', release_date: '1979-05-25', poster_path: null, genre_ids: [27] },
        { id: 679, title: 'Aliens', release_date: '1986-07-18', poster_path: null, genre_ids: [28] },
        { id: 8077, title: 'Alien³', release_date: '1992-05-22', poster_path: '/alien3.jpg', genre_ids: [878] },
      ],
    },
  })
  const { writes } = await mockSupabase(page, { user_streaming: VOCI() })
  await entra(page)
  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption('Film › Horror')
  await scaffali(page).getByRole('button', { name: 'Alien (cofanetto, 2 film)' }).click()
  const cofanetto = page.getByRole('dialog', { name: 'Alien' })
  await expect(cofanetto.getByRole('img', { name: 'Manca: Alien³' })).toBeAttached()
  // Come in un Blu-ray: aperta, a destra il libretto, coi film della saga che mancano.
  await cofanetto.getByRole('button', { name: 'Apri la custodia' }).click()
  await expect(cofanetto.getByRole('region', { name: 'Libretto della custodia' })).toContainText('Della saga «Alien» nella videoteca manca')
  await cofanetto.getByRole('button', { name: 'Metti «Alien³» in Da vedere' }).click()
  await expect(cofanetto.getByText('✓ In «Da vedere»')).toBeVisible()
  // Salvato davvero nell'archivio, da vedere.
  expect(writes.some((w) => w.table === 'user_titles' && JSON.stringify(w.body).includes('"tmdb_id":8077') && JSON.stringify(w.body).includes('"status":"to_watch"'))).toBe(true)
})

test('una raccolta fatta dalla cartella ha per copertina il logo dello studio che ha fatto tutti i suoi film', async ({ page }) => {
  // Due film in «FILM/Pixar Collection», accanto agli altri.
  const pixar = [
    { file: 'FILM/Pixar Collection/Toy.Story.1995.mp4', tmdb: 862, titolo: 'Toy Story', anno: '1995' },
    { file: 'FILM/Pixar Collection/Cars.2006.mp4', tmdb: 920, titolo: 'Cars', anno: '2006' },
  ].map((f, i) => ({ ...f, peso: 7_000_000 + i, nome: f.file.split('/').pop() as string }))
  await page.addInitScript((pixar) => {
    const w = window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }
    const prima = w.showDirectoryPicker
    w.showDirectoryPicker = async () => {
      const ciak = await prima()
      const cartella = await (await ciak.getDirectoryHandle('FILM')).getDirectoryHandle('Pixar Collection', { create: true })
      for (const f of pixar) {
        const scrivi = await (await cartella.getFileHandle(f.nome, { create: true })).createWritable()
        await scrivi.truncate(f.peso)
        await scrivi.close()
      }
      return ciak
    }
  }, pixar)
  const studi = { production_companies: [{ id: 3, name: 'Pixar', logo_path: '/pixar-logo.png' }, { id: 2, name: 'Walt Disney Pictures', logo_path: '/disney-logo.png' }] }
  await mockTmdb(page, {
    detailOf: (tipo, n) => {
      const f = pixar.find((x) => x.tmdb === n)
      return f ? movieDetail(n, f.titolo, { release_date: `${f.anno}-01-01`, genres: [{ id: 16, name: 'Animazione' }], ...studi }) : DETTAGLI[`${tipo}-${n}`]
    },
  })
  await mockSupabase(page, {
    user_streaming: [
      voce('alien', 348, 'Alien'),
      ...pixar.map((f) => ({ ...voce('alien', f.tmdb, f.titolo), id: `s-${f.tmdb}`, drive_file_id: idLocale({ name: f.nome, size: f.peso }), nome_file: f.nome })),
    ],
  })
  await entra(page)

  const cofanetto = page.getByRole('button', { name: /\(cofanetto, 2 film\)$/ })
  // La cartella nomina Pixar, non Disney: il logo è quello di Pixar soltanto.
  await expect(cofanetto.getByRole('img', { name: 'Pixar' })).toBeAttached()
  await expect(cofanetto.getByRole('img', { name: 'Walt Disney Pictures' })).toHaveCount(0)
})

test('per sottogenere: dalle parole chiave del catalogo, e quello scelto a mano si salva e resta', async ({ page }) => {
  // TMDB manda le parole chiave dei film in `keywords`, quelle delle serie in `results`.
  const parole = (...nomi: string[]) => nomi.map((name, i) => ({ id: 900 + i, name }))
  await mockTmdb(page, {
    detailOf: (tipo, n) => {
      const base = DETTAGLI[`${tipo}-${n}`]
      if (n === 348) return { ...base, keywords: { keywords: parole('spaceship', 'monster') } }
      if (n === 126308) return { ...base, keywords: { results: parole('feudal japan', 'biography') } }
      return base
    },
  })
  const supabase = await mockSupabase(page, {
    user_streaming: [
      voce('alien', 348, 'Alien'),
      voce('aliens', 679, 'Aliens', { posizione: 3000 }),
      voce('song', 110416, 'La canzone del mare'),
      voce('shogun1', 126308, 'Shōgun', { media_type: 'tv', stagione: 1, episodio: 1, visto_il: '2026-09-01T20:00:00Z' }),
      voce('shogun2', 126308, 'Shōgun', { media_type: 'tv', stagione: 1, episodio: 2 }),
    ],
  })
  await entra(page)
  await page.getByRole('tab', { name: 'Sottogenere' }).click()

  // «monster» è Creature fra gli horror; «biography» è Biografico fra i drammi.
  await expect(page.getByRole('region', { name: 'Reparto Horror: Creature' }).getByRole('button', { name: 'Alien (1979)' })).toBeAttached()
  await expect(page.getByRole('region', { name: 'Reparto Dramma: Biografico' }).getByRole('button', { name: /^Sh.gun/ })).toBeAttached()
  // Aliens non ha parole chiave che dicano un sottogenere: resta nello scaffale del suo genere.
  await expect(page.getByRole('region', { name: 'Reparto Azione', exact: true }).getByRole('button', { name: 'Aliens (1986)' })).toBeAttached()

  // Lo si sceglie a mano dalla custodia.
  await page.getByRole('combobox', { name: 'Vai al reparto' }).selectOption('Film › Azione')
  await scaffali(page).getByRole('button', { name: 'Aliens (1986)' }).click()
  const custodia = page.getByRole('dialog', { name: 'Aliens' })
  // Il sottogenere sta nel libretto: si sceglie a custodia aperta.
  await custodia.getByRole('button', { name: 'Apri la custodia' }).click()
  await custodia.getByRole('button', { name: '✎ Scegli' }).click()
  await custodia.getByRole('button', { name: 'Vendetta' }).click()
  await custodia.getByRole('button', { name: 'Salva' }).click()
  await expect(custodia.getByText('Sottogenere: Vendetta (scelto da te)')).toBeVisible()
  expect(supabase.writes.filter((w) => w.table === 'user_sottogeneri').flatMap((w) => w.body)).toEqual([
    expect.objectContaining({ tmdb_id: 679, media_type: 'movie', sottogenere: 'Vendetta' }),
  ])
  await custodia.getByRole('button', { name: 'Rimetti sullo scaffale' }).click()
  await expect(page.getByRole('region', { name: 'Reparto Azione: Vendetta' }).getByRole('button', { name: 'Aliens (1986)' })).toBeAttached()

  // Riaprendo il negozio la scelta c'è ancora.
  await page.reload()
  await expect(page.getByRole('region', { name: 'Reparto Azione: Vendetta' }).getByRole('button', { name: 'Aliens (1986)' })).toBeAttached()
})

test('la pianta del negozio all’ingresso porta al reparto scelto', async ({ page }) => {
  await entra(page)
  const pianta = page.getByRole('region', { name: 'Pianta della cineteca' })
  await expect(pianta).toContainText('Corsia 1 · Film')
  await expect(pianta).toContainText('Corsia 2 · Serie TV')
  const prima = await sala(page)
  // In 3D può essere di lato rispetto a dove si guarda: il clic arriva lo stesso.
  await pianta.getByRole('button', { name: 'Vai a Serie TV › Dramma' }).evaluate((b) => (b as HTMLButtonElement).click())
  await expect.poll(() => sala(page)).not.toBe(prima)
  await page.getByRole('region', { name: 'Reparto Dramma' }).getByRole('button', { name: /^Sh.gun/ }).click()
  await expect(page.getByRole('dialog', { name: /Sh.gun/ })).toBeVisible()
})

test('il negozio è arredato coi tuoi gusti: l’espositore dei tuoi consigliati all’ingresso, coi tuoi preferiti', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cinevault_identity', JSON.stringify({ nickname: 'Baldborne', avatarUrl: '' })))
  // Nell'archivio: Alien preferito, Aliens votato 4.
  const titolo = (tmdb_id: number, title: string, extra: Record<string, unknown>) => ({
    id: `t-${tmdb_id}`, user_id: E2E_USER.id, tmdb_id, media_type: 'movie', title, poster_path: `/poster-${tmdb_id}.jpg`, status: 'watched',
    is_favorite: false, personal_rating: null, notes: null, watched_at: '2026-01-01', genre_ids: [27], rewatch: false, created_at: '2026-01-01', updated_at: '2026-01-01', ...extra,
  })
  await mockSupabase(page, {
    user_streaming: [voce('alien', 348, 'Alien'), voce('aliens', 679, 'Aliens', { posizione: 3000 }), voce('song', 110416, 'La canzone del mare')],
    user_titles: [titolo(348, 'Alien', { is_favorite: true }), titolo(679, 'Aliens', { personal_rating: 4 })],
  })
  await entra(page)

  const espositore = page.getByRole('region', { name: 'I consigliati di Baldborne' })
  // Il preferito prima del votato; chi non è nei tuoi gusti non c'è.
  await expect(espositore.getByRole('button')).toHaveCount(2)
  await expect(espositore.getByRole('button').first()).toHaveAccessibleName('Alien (1979)')
  await expect(espositore.getByRole('button').nth(1)).toHaveAccessibleName('Aliens (1986)')
  // Si prende come una custodia degli scaffali.
  await espositore.getByRole('button', { name: 'Alien (1979)' }).click()
  await expect(page.getByRole('dialog', { name: 'Alien' })).toBeVisible()
})

test('ad Halloween la cineteca si addobba: l’espositore all’ingresso ha i titoli della festa', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-10-31T20:00:00'))
  // Alien è un horror; Aliens, per TMDB, parla di Halloween.
  await mockTmdb(page, {
    detailOf: (tipo, n) =>
      n === 679 ? { ...DETTAGLI['movie-679'], keywords: { keywords: [{ id: 3335, name: 'halloween' }] } } : DETTAGLI[`${tipo}-${n}`],
  })
  await entra(page)
  const festa = page.getByRole('region', { name: '🎃 Notte di Halloween' })
  await expect(festa.getByRole('button', { name: 'Alien (1979)' })).toBeAttached()
  await expect(festa.getByRole('button', { name: 'Aliens (1986)' })).toBeAttached()
  await expect(festa.getByRole('button', { name: /canzone del mare/ })).toHaveCount(0)
  await expect(page.getByRole('region', { name: /I consigliati/ })).toHaveCount(0)
})

test('gli addobbi di stagione si spengono dalle Impostazioni: torna l’espositore dei consigliati', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-10-31T20:00:00'))
  await mockTmdb(page, {
    detailOf: (tipo, n) =>
      n === 679 ? { ...DETTAGLI['movie-679'], keywords: { keywords: [{ id: 3335, name: 'halloween' }] } } : DETTAGLI[`${tipo}-${n}`],
  })
  await page.goto('/settings')
  const addobbi = page.getByRole('region', { name: 'Addobbi di stagione' }).getByRole('checkbox')
  await expect(addobbi).toBeChecked()
  await addobbi.uncheck()
  await entra(page)
  await expect(scaffali(page).getByRole('button', { name: 'Alien (1979)' })).toBeAttached()
  await expect(page.getByRole('region', { name: '🎃 Notte di Halloween' })).toHaveCount(0)
})

test('all’ingresso «Continua a guardare» ha ciò che hai lasciato a metà, e la custodia si prende da lì', async ({ page }) => {
  await entra(page)
  const continua = page.getByRole('region', { name: 'Continua a guardare' })
  // Aliens è lasciato a metà, di Shōgun si è visto il primo episodio; Alien, mai cominciato, no.
  await expect(continua.getByRole('button')).toHaveCount(2)
  await expect(continua.getByRole('button', { name: /^Sh.gun/ })).toBeVisible()
  await expect(continua.getByRole('button', { name: 'Alien (1979)' })).toHaveCount(0)
  await continua.getByRole('button', { name: 'Aliens (1986)' }).click()
  await expect(page.getByRole('dialog', { name: 'Aliens' }).getByText('Lasciato a metà')).toBeVisible()

  // Presa dall'espositore, dice dove sta sugli scaffali e ci porta: la sua
  // copia nel reparto è lì davanti, indicata.
  const allIngresso = await sala(page)
  await page.getByRole('dialog', { name: 'Aliens' }).getByRole('button', { name: '📍 Sullo scaffale: Azione' }).click()
  await expect(page.getByRole('dialog', { name: 'Aliens' })).toHaveCount(0)
  await expect.poll(() => sala(page)).not.toBe(allIngresso)
  const alSuoPosto = scaffali(page).getByRole('button', { name: 'Aliens (1986)' })
  await expect(alSuoPosto).toBeInViewport()
  await expect(alSuoPosto).toHaveAttribute('data-indicata', '')
})

test('dalla scheda di un titolo «Prendilo dalla cineteca» porta davanti al suo scaffale, con la custodia in mano', async ({ page }) => {
  await entra(page)
  // Una ricerca che lo nasconde: arrivando per prenderlo, gli scaffali tornano a mostrare tutto.
  await page.getByRole('searchbox', { name: 'Cerca nella cineteca' }).fill('canzone')
  const allIngresso = await sala(page)
  await page.goto('/title/movie/679')
  await page.getByRole('link', { name: '🎞️ Prendilo dalla cineteca' }).click()
  await expect(page).toHaveURL(/\/streaming\/cineteca$/)
  await expect(page.getByRole('dialog', { name: 'Aliens' }).getByText('Lasciato a metà')).toBeVisible()
  await expect(page.getByRole('searchbox', { name: 'Cerca nella cineteca' })).toHaveValue('')
  await expect.poll(() => sala(page)).not.toBe(allIngresso)
  await page.getByRole('dialog', { name: 'Aliens' }).getByRole('button', { name: 'Rimetti sullo scaffale' }).click()
  await expect(scaffali(page).getByRole('button', { name: 'Aliens (1986)' })).toBeInViewport()

  // Un titolo che nella videoteca non c'è: lo si dice, invece di lasciare all'ingresso senza spiegazioni.
  await page.goto('/streaming/cineteca?prendi=movie-999')
  await expect(page.getByRole('status').filter({ hasText: 'Quel titolo non è sugli scaffali' })).toBeVisible()
  await expect(page).toHaveURL(/\/streaming\/cineteca$/)
})

test('la pianta vista dall’alto dice dove sei, e un reparto toccato porta lì', async ({ page }) => {
  await entra(page)
  const prima = await sala(page)
  await page.getByRole('button', { name: 'Pianta', exact: true }).click()
  const mappa = page.getByRole('dialog', { name: 'La cineteca vista dall’alto' })
  await expect(mappa.getByRole('img', { name: 'Sei qui' })).toBeVisible()
  // Con la pianta aperta i tasti non fanno camminare.
  // (Si confronta dove si è, non la prospettiva, che segue l'altezza della finestra.)
  const qui = await dove(page)
  await page.keyboard.down('w')
  await page.waitForTimeout(300)
  await page.keyboard.up('w')
  expect(await dove(page)).toBe(qui)
  await mappa.getByRole('button', { name: 'Vai a Serie TV › Dramma' }).click()
  await expect(mappa).toHaveCount(0)
  await expect.poll(() => sala(page)).not.toBe(prima)
  await scaffali(page).getByRole('button', { name: /^Sh.gun/ }).click()
  await expect(page.getByRole('dialog', { name: /Sh.gun/ })).toBeVisible()
})

test('a 1280 pixel la testata della cineteca sta su una riga: la sala resta più alta', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await entra(page)
  // Si misura quando ci sono: di un elemento non ancora a schermo la misura è
  // nulla, e sotto carico il test cadeva lì invece che sulla testata.
  const navigazione = page.getByRole('navigation', { name: 'Vista della videoteca' })
  await expect(navigazione).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Cineteca' })).toBeVisible()
  const titolo = (await page.getByRole('heading', { name: 'Cineteca' }).boundingBox())!
  // Anche la porta per la Sala, in testa, sta sulla stessa riga.
  const porta = (await page.getByRole('link', { name: 'Torna alla Sala' }).boundingBox())!
  expect(Math.abs(porta.y + porta.height / 2 - (titolo.y + titolo.height / 2))).toBeLessThan(12)
  const vista = (await navigazione.boundingBox())!
  // L'ultimo elemento della testata sta sulla stessa riga del primo.
  expect(Math.abs(vista.y + vista.height / 2 - (titolo.y + titolo.height / 2))).toBeLessThan(12)
})

test('dalla cineteca si torna alla Sala', async ({ page }) => {
  // La Cineteca copre il menu: prima, per uscire, si passava dall'Elenco.
  await entra(page)
  await page.getByRole('link', { name: 'Torna alla Sala' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: /al cinema/ })).toBeVisible()
})

test('il commesso propone cosa guardare stasera fra ciò che non hai visto, e porge la custodia', async ({ page }) => {
  await entra(page)
  await page.getByRole('button', { name: 'Il commesso', exact: true }).click()
  const commesso = page.getByRole('dialog', { name: 'Stasera cosa guardo?' })
  // Tutto dura quasi due ore: in mezz'ora non c'è niente, e lo dice.
  await commesso.getByRole('button', { name: 'Mezz’ora' }).click()
  await expect(commesso.getByRole('status')).toContainText('non ne trovo che stiano in mezz’ora')
  await commesso.getByRole('button', { name: 'Due ore', exact: true }).click()
  const proposte = commesso.getByRole('list', { name: 'Le proposte del commesso' })
  // Prima ciò che hai lasciato a metà; mai ciò che hai visto.
  await expect(proposte.getByRole('listitem').filter({ hasText: 'Aliens' })).toContainText('L’avevi lasciato a metà')
  await expect(proposte).toContainText('Dura 1 h 58 min')
  // Una maratona vuole due episodi (o due film di una saga) nel tempo: a Shōgun
  // resta un episodio solo, e lo dice; poi si torna a una cosa sola.
  await commesso.getByRole('button', { name: '🍿 Maratona' }).click()
  await expect(commesso.getByRole('status')).toContainText('Per una maratona servono almeno due episodi')
  await commesso.getByRole('button', { name: 'Una cosa sola' }).click()
  await proposte.getByRole('button', { name: 'Portami «Aliens»' }).click()
  await expect(commesso).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'Aliens' }).getByText('Lasciato a metà')).toBeVisible()
})

test('senza una videoteca collegata la cineteca dice dove collegarla', async ({ page }) => {
  await page.goto('/streaming/cineteca')
  await expect(page.getByText('La cineteca è vuota')).toBeVisible()
  await expect(page.getByText(/Collega la cartella dei film o il server di casa/)).toBeVisible()
  await page.getByRole('link', { name: '☰ Elenco' }).click()
  await expect(page).toHaveURL(/\/streaming$/)
})

test.describe('sul tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true })

  test('si cammina col dito: la levetta spinta in su porta avanti, lasciata ci si ferma', async ({ page }) => {
    await page.clock.install()
    await entra(page)
    await expect(page.getByText('Trascina per guardarti intorno · la levetta per camminare')).toBeVisible()
    const levetta = page.getByRole('group', { name: 'Levetta per camminare' })
    await expect(levetta).toBeVisible()
    // L'inerzia avanza a ogni fotogramma. In CI le attese reali potevano
    // finire mentre la sala stava ancora frenando.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
    const box = (await levetta.boundingBox())!
    const prima = await dove(page)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y - 20)
    await page.clock.runFor(150)
    const inMoto = await dove(page)
    expect(inMoto).not.toBe(prima)
    // Avanti, senza girare.
    expect(inMoto).toContain('rotateY(0rad)')
    await page.mouse.up()
    // Lasciata, dopo la frenata la sala non si muove più.
    await page.clock.runFor(500)
    const fermo = await dove(page)
    await page.clock.runFor(200)
    expect(await dove(page)).toBe(fermo)
  })
})

test.describe('sul telefono', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('la testata sta su una riga: ricerca, pianta e commesso fuori, il resto in «Filtri»', async ({ page }) => {
    // Erano quattro righe, un terzo dello schermo, e la sala restava piccola.
    await entra(page)
    const testata = page.locator('header', { has: page.getByRole('searchbox', { name: 'Cerca nella cineteca' }) })
    await expect(page.getByRole('button', { name: 'Pianta' })).toBeVisible()
    await expect(page.getByRole('tablist', { name: 'Scaffali per' })).toBeHidden()
    expect((await testata.boundingBox())!.height).toBeLessThan(70)

    await page.getByRole('button', { name: 'Filtri' }).click()
    await page.getByRole('tablist', { name: 'Scaffali per' }).getByRole('tab', { name: 'Anno' }).click()
    await expect(page.getByRole('combobox', { name: 'Vai al reparto' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Vista della videoteca' })).toBeVisible()
    // Il pulsante dice che un filtro è cambiato, anche a tendina chiusa.
    await page.getByRole('button', { name: /^Filtri/ }).click()
    await expect(page.getByRole('button', { name: 'Filtri (1)' })).toBeVisible()
  })

  test('il suggerimento non copre la levetta né le frecce, e la pagina non scorre di lato', async ({ page }) => {
    await entra(page)
    const suggerimento = page.getByText(/Trascina per guardarti intorno · la levetta per camminare · tocca una custodia/)
    await expect(suggerimento).toBeVisible()
    // Quello per la tastiera, in basso a sinistra, sul telefono non c'è: stava sotto la levetta.
    await expect(page.getByText('Clicca una custodia per prenderla.')).toBeHidden()
    const scatola = (await suggerimento.boundingBox())!
    for (const comando of [page.getByRole('group', { name: 'Levetta per camminare' }), page.getByRole('button', { name: 'Avanti' }), page.getByRole('button', { name: 'Gira a sinistra' })]) {
      const b = (await comando.boundingBox())!
      const siToccano = scatola.x < b.x + b.width && b.x < scatola.x + scatola.width && scatola.y < b.y + b.height && b.y < scatola.y + scatola.height
      expect(siToccano).toBe(false)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  })
})

test.describe('su uno schermo a densità 1,5 (un 4K con Windows al 150%)', () => {
  // Lì gli scaffali sono disegnati a 1,33 e non al doppio: con una scritta di
  // misura fissa la custodia era stretta.
  test.use({ deviceScaleFactor: 1.5 })
test('una custodia senza copertina porta il titolo scritto a misura della custodia: le parole non vanno a capo a pezzi', async ({ page }) => {
  // Un file che TMDB non riconosce: sullo scaffale resta il suo nome.
  await mockCartella(page, [['FILM/Holmes (2009).mp4', 6_100_000]])
  await page.route('**/api/tmdb*', (route) => {
    const path = new URL(route.request().url()).searchParams.get('path') ?? ''
    return path.startsWith('/search') ? route.fulfill({ json: { page: 1, results: [], total_pages: 1, total_results: 0 } }) : route.fallback()
  })
  await entra(page)
  const custodia = scaffali(page).getByRole('button', { name: /^Holmes/ })
  await expect(custodia).toBeVisible()
  // Quante righe occupa la parola «Holmes»: una sola.
  const righe = await custodia.evaluate((el) => {
    const testo = Array.from(el.querySelectorAll('span')).map((s) => s.firstChild).find((n): n is Text => n?.nodeType === Node.TEXT_NODE && /Holmes/.test(n.textContent ?? ''))
    if (!testo) return -1
    const r = document.createRange()
    const i = (testo.textContent ?? '').indexOf('Holmes')
    r.setStart(testo, i)
    r.setEnd(testo, i + 'Holmes'.length)
    return new Set(Array.from(r.getClientRects(), (q) => Math.round(q.top))).size
  })
  expect(righe).toBe(1)
})
})

test('la sezione YouTube: niente ricerche su TMDB, gli scaffali sono i canali e la copertina è la miniatura accanto', async ({ page }) => {
  await mockCartella(page, [
    ['YouTube/Games/Outlast 2 Full Game [abcdefghijk].mp4', 6_100_000],
    ['YouTube/Games/Outlast 2 Full Game [abcdefghijk].webp', 30_000],
    // Corto e leggero: non è il promo di una release.
    ['YouTube/Ricetta veloce [bbbbbbbbbbb].mp4', 900_000],
  ])
  // La miniatura dev'essere un'immagine vera: una di soli zeri il browser non
  // la mostra, e la copertina torna giustamente al titolo scritto.
  await page.addInitScript(() => {
    const w = window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }
    const prima = w.showDirectoryPicker
    w.showDirectoryPicker = async () => {
      const ciak = await prima()
      const games = await (await ciak.getDirectoryHandle('YouTube')).getDirectoryHandle('Games')
      const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0))
      const scrivi = await (await games.getFileHandle('Outlast 2 Full Game [abcdefghijk].webp')).createWritable()
      await scrivi.write(png)
      await scrivi.close()
      return ciak
    }
  })
  const ricerche: string[] = []
  page.on('request', (r) => {
    const path = new URL(r.url()).searchParams.get('path') ?? ''
    if (r.url().includes('/api/tmdb') && path.startsWith('/search')) ricerche.push(decodeURIComponent(r.url()))
  })
  await entra(page)
  const games = page.getByRole('region', { name: 'Reparto Games' })
  const outlast = games.getByRole('button', { name: 'Outlast 2 Full Game' })
  await expect(outlast).toBeAttached()
  await expect(outlast.locator('img')).toHaveAttribute('src', /^blob:/)
  await expect(page.getByRole('region', { name: 'Reparto Video' }).getByRole('button', { name: 'Ricetta veloce' })).toBeAttached()
  // TMDB non conosce i video di YouTube: non si cercano.
  expect(ricerche.filter((u) => /outlast|ricetta/i.test(u))).toEqual([])
  // Nella testata la corsia ha il suo nome.
  await expect(page.getByRole('combobox', { name: 'Vai al reparto' }).locator('optgroup[label="YouTube"]')).toBeAttached()
})
