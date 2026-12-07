import { test, expect } from '@playwright/test'
import { mockTmdb, mockSupabase, mockAiApi, signIn, E2E_USER } from './support/mocks'
import { movieDetail } from './support/fixtures'

// Le azioni sulla scheda di un titolo: stato, preferito, "da rivedere", voto,
// note e diario. È il punto in cui l'utente costruisce la propria collezione,
// quindi qui i test guardano anche *cosa* viene salvato, non solo cosa appare.

test.beforeEach(async ({ page }) => {
  await signIn(page)
  await mockAiApi(page)
  await mockTmdb(page, { detail: movieDetail(550, 'Fight Club') })
})

test('un ospite vede l’invito ad accedere invece dei pulsanti', async ({ page }) => {
  await page.context().clearCookies()
  const fresh = await page.context().newPage()
  await mockTmdb(fresh, { detail: movieDetail(550, 'Fight Club') })
  await mockSupabase(fresh)
  await fresh.goto('/title/movie/550')

  await expect(fresh.getByText(/Accedi.*per aggiungere questo titolo/s)).toBeVisible()
  await expect(fresh.getByRole('button', { name: /Aggiungi ai preferiti/ })).toHaveCount(0)
  await fresh.close()
})

test('segnare "Visto" salva lo stato con la data e lo mostra come attivo', async ({ page }) => {
  const db = await mockSupabase(page)
  await page.goto('/title/movie/550')

  await page.getByRole('button', { name: 'Visto', exact: true }).click()

  // Il pulsante diventa attivo e la riga compare in collezione…
  await expect(page.getByRole('button', { name: '✓ Visto' })).toBeVisible()
  await expect(page.getByText(/Nella tua collezione · stato:/)).toBeVisible()

  // …con lo stato giusto e la data di visione impostata.
  const row = db.tables.user_titles?.[0] as Record<string, unknown>
  expect(row).toMatchObject({ tmdb_id: 550, media_type: 'movie', status: 'watched' })
  expect(row.watched_at).toBeTruthy()
})

test('ri-cliccare lo stato attivo toglie il titolo dalla collezione', async ({ page }) => {
  const db = await mockSupabase(page)
  await page.goto('/title/movie/550')

  await page.getByRole('button', { name: 'Da vedere', exact: true }).click()
  await expect(page.getByRole('button', { name: '✓ Da vedere' })).toBeVisible()

  await page.getByRole('button', { name: '✓ Da vedere' }).click()

  await expect(page.getByText(/Nella tua collezione/)).toHaveCount(0)
  expect(db.tables.user_titles).toHaveLength(0)
})

test('«Rimuovi dalla collezione» toglie il titolo, chiedendo prima se si perdono voto e preferito', async ({ page }) => {
  const db = await mockSupabase(page)
  await page.goto('/title/movie/550')

  await page.getByRole('button', { name: /Aggiungi ai preferiti/ }).click()
  await expect(page.getByRole('button', { name: '❤️ Preferito' })).toBeVisible()

  // Ci si ripensa: resta tutto com'era.
  page.once('dialog', (d) => d.dismiss())
  await page.getByRole('button', { name: /Rimuovi dalla collezione/ }).click()
  await expect(page.getByRole('button', { name: '❤️ Preferito' })).toBeVisible()
  expect(db.tables.user_titles).toHaveLength(1)

  // Confermato: il titolo esce dalla collezione e il pulsante sparisce con lui.
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: /Rimuovi dalla collezione/ }).click()
  await expect(page.getByText(/Nella tua collezione/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Rimuovi dalla collezione/ })).toHaveCount(0)
  expect(db.tables.user_titles).toHaveLength(0)
})

test('aggiungere ai preferiti implica averlo visto', async ({ page }) => {
  const db = await mockSupabase(page)
  await page.goto('/title/movie/550')

  await page.getByRole('button', { name: /Aggiungi ai preferiti/ }).click()

  await expect(page.getByRole('button', { name: '❤️ Preferito' })).toBeVisible()
  // Lo stato passa a "Visto" da solo: un titolo che ami l'hai guardato.
  await expect(page.getByRole('button', { name: '✓ Visto' })).toBeVisible()
  expect(db.tables.user_titles?.[0]).toMatchObject({ is_favorite: true, status: 'watched' })
})

test('togliere il preferito non cancella lo stato', async ({ page }) => {
  const db = await mockSupabase(page)
  await page.goto('/title/movie/550')

  await page.getByRole('button', { name: /Aggiungi ai preferiti/ }).click()
  await expect(page.getByRole('button', { name: '❤️ Preferito' })).toBeVisible()

  await page.getByRole('button', { name: '❤️ Preferito' }).click()

  await expect(page.getByRole('button', { name: /Aggiungi ai preferiti/ })).toBeVisible()
  await expect(page.getByRole('button', { name: '✓ Visto' })).toBeVisible()
  expect(db.tables.user_titles?.[0]).toMatchObject({ is_favorite: false, status: 'watched' })
})

test('"Rivedi" rimette un film visto nella watchlist senza perdere lo stato', async ({ page }) => {
  const db = await mockSupabase(page, {
    user_titles: [
      {
        id: 'row-1',
        user_id: E2E_USER.id,
        tmdb_id: 550,
        media_type: 'movie',
        title: 'Fight Club',
        poster_path: '/p.jpg',
        status: 'watched',
        is_favorite: false,
        personal_rating: null,
        notes: null,
        watched_at: '2025-01-01T00:00:00Z',
        genre_ids: [18],
        rewatch: false,
        created_at: '2025-01-01T00:00:00Z',
        updated_at: '2025-01-01T00:00:00Z',
      },
    ],
  })
  await page.goto('/title/movie/550')

  await page.getByRole('button', { name: '🔁 Rivedi' }).click()

  await expect(page.getByRole('button', { name: '🔁 Da rivedere' })).toBeVisible()
  const row = db.tables.user_titles[0] as Record<string, unknown>
  expect(row.rewatch).toBe(true)
  expect(row.status).toBe('watched') // lo stato non cambia
})

test('il titolo aggiunto compare poi nella lista corrispondente', async ({ page }) => {
  // Verifica end-to-end del giro completo: salvo dalla scheda, poi apro la
  // lista e lo ritrovo — è ciò che l'utente si aspetta davvero.
  await mockSupabase(page)
  await page.goto('/title/movie/550')

  await page.getByRole('button', { name: 'Da vedere', exact: true }).click()
  await expect(page.getByRole('button', { name: '✓ Da vedere' })).toBeVisible()

  await page.goto('/lists/watchlist')
  await expect(page.getByText('Fight Club')).toBeVisible()
})

// ── Il voto, dalla pagina del film ────────────────────────────────────────
// Le stelle cliccabili c'erano ovunque tranne dove uno le cerca: sulla scheda
// del titolo, cioè dove si arriva appena finito di guardarlo. Lì il voto era
// scritto come testo e basta.
//
// Il locator passa dal gruppo «Il tuo voto»: anche le card consigliate più
// sotto hanno le loro stelle. E `exact` non è un vezzo: senza, «5 stelle»
// corrisponde anche a «0.5 stelle», «1.5 stelle» e via così.
const stelle = (page: import('@playwright/test').Page, nome: string) =>
  page.getByRole('group', { name: 'Il tuo voto' }).getByRole('button', { name: nome, exact: true })

test('si può votare un film dalla sua scheda', async ({ page }) => {
  const db = await mockSupabase(page, {
    user_titles: [
      {
        id: 't-550', user_id: E2E_USER.id, tmdb_id: 550, media_type: 'movie',
        title: 'Fight Club', poster_path: '/p.jpg', status: 'watched',
        is_favorite: false, personal_rating: null, watched_at: '2026-01-01T00:00:00Z',
        created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
      },
    ],
  })
  await page.goto('/title/movie/550')

  await stelle(page, '4.5 stelle').click()

  // Il mezzo voto arriva davvero al database, non solo a schermo.
  await expect.poll(() => db.tables.user_titles[0].personal_rating).toBe(4.5)
})

test('votare un film non ancora in collezione lo segna come visto', async ({ page }) => {
  // Dare un voto vuol dire averlo guardato: chiedere anche di premere «Visto»
  // sarebbe un passaggio in più per dire una cosa che si è già detta.
  const db = await mockSupabase(page, { user_titles: [] })
  await page.goto('/title/movie/550')

  await stelle(page, '5 stelle').click()

  await expect.poll(() => db.tables.user_titles?.length ?? 0).toBe(1)
  expect(db.tables.user_titles[0]).toMatchObject({ personal_rating: 5, status: 'watched' })
  await expect(page.getByRole('button', { name: '✓ Visto' })).toBeVisible()
})

test('togliere il voto non toglie lo stato', async ({ page }) => {
  const db = await mockSupabase(page, {
    user_titles: [
      {
        id: 't-550', user_id: E2E_USER.id, tmdb_id: 550, media_type: 'movie',
        title: 'Fight Club', poster_path: '/p.jpg', status: 'watched',
        is_favorite: false, personal_rating: 3, watched_at: '2026-01-01T00:00:00Z',
        created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
      },
    ],
  })
  await page.goto('/title/movie/550')

  // Ri-cliccare il voto già dato lo azzera: è la via d'uscita da un voto
  // messo per sbaglio.
  await stelle(page, '3 stelle').click()

  await expect.poll(() => db.tables.user_titles[0].personal_rating).toBeNull()
  expect(db.tables.user_titles[0].status).toBe('watched')
  await expect(page.getByRole('button', { name: '✓ Visto' })).toBeVisible()
})

test('la scheda ha «Vai a» per le sezioni; di una serie gli episodi vengono subito, e il trailer non si ripete sotto la testata', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await mockTmdb(page, {
    detailOf: () => movieDetail(126308, 'Shōgun', {
      name: 'Shōgun',
      seasons: [{ id: 1, season_number: 1, episode_count: 10, name: 'Stagione 1', poster_path: null, air_date: '2024-02-27' }],
      videos: { results: [{ key: 'aaaaaaaaaaa', site: 'YouTube', type: 'Trailer', official: true }] },
    }),
  })
  await mockSupabase(page)
  await page.goto('/title/tv/126308')

  // Gli episodi stavano sotto trailer e scheda tecnica: ora vengono prima.
  // Di livello 2: «Episodio 1» è anche il titolo (livello 3) di una riga.
  await expect(page.getByRole('heading', { name: '📺 Episodi', level: 2 })).toBeVisible()
  // Una stagione sola: niente tendina per sceglierla.
  await expect(page.getByRole('combobox', { name: 'Stagione', exact: true })).toHaveCount(0)
  const titoli = await page.getByRole('heading', { level: 2 }).allTextContents()
  const dove = (testo: string) => titoli.findIndex((t) => t.includes(testo))
  await expect(page.getByRole('heading', { name: /Trailer/ })).toBeVisible()
  expect(dove('📺 Episodi')).toBeGreaterThan(-1)
  expect(dove('📺 Episodi')).toBeLessThan(dove('Trailer'))

  // Sul computer il trailer va in cima alla scheda: la sezione non lo ripete
  // (era un doppione), e «▶ Guarda il trailer» lo mostra lassù.
  await expect(page.getByRole('img', { name: 'Trailer' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '▶ Guarda il trailer' })).toBeVisible()

  const indice = page.getByRole('navigation', { name: 'Vai a' })
  await indice.getByRole('button', { name: '📋 Scheda tecnica' }).click()
  await expect(page.getByRole('heading', { name: /Scheda tecnica/ })).toBeInViewport()
  await expect(page).toHaveURL(/\/title\/tv\/126308$/)
})

test('la testata come su una piattaforma: il logo al posto del titolo, l’età, e il trailer che parte da solo in sottofondo', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await mockTmdb(page, {
    detailOf: () => movieDetail(348, 'Alien', {
      videos: { results: [{ key: 'trailer-alien', site: 'YouTube', type: 'Trailer', official: true }] },
      images: { logos: [{ file_path: '/logo-alien.png', iso_639_1: 'it', aspect_ratio: 4 }] },
      release_dates: { results: [{ iso_3166_1: 'IT', release_dates: [{ certification: 'VM14' }] }] },
    }),
  })
  await mockSupabase(page)
  await page.goto('/title/movie/348')

  // Il titolo è il suo logo, ma si chiama ancora «Alien».
  const titolo = page.getByRole('heading', { level: 1, name: 'Alien' })
  await expect(titolo.getByRole('img', { name: 'Alien' })).toHaveAttribute('src', /\/logo-alien\.png$/)
  await expect(page.getByTitle('Età consigliata')).toHaveText('14+')

  // Il trailer parte da solo dopo un attimo, muto, e si mostra quando suona.
  const riquadro = page.locator('iframe[src*="youtube-nocookie.com/embed/trailer-alien"]')
  await expect(riquadro).toHaveCount(0)
  await expect(riquadro).toHaveCount(1, { timeout: 6000 })
  await expect(riquadro).toHaveAttribute('src', /autoplay=1&mute=1/)
  await expect(riquadro).not.toHaveClass(/opacity-0/)
  // L'audio si attiva dal pulsante tondo: il comando arriva al lettore.
  await page.getByRole('button', { name: 'Attiva l’audio del trailer di Alien' }).click()
  await expect.poll(() => riquadro.contentFrame().locator('html').evaluate(() => document.title)).toContain('unMute')
  // La sezione «Trailer» non ripete il video: «▶ Guarda il trailer» lo
  // mostra in cima, intero, con l'audio e da capo; il testo si fa da parte.
  await expect(page.getByRole('img', { name: 'Trailer' })).toHaveCount(0)
  await page.getByRole('button', { name: '▶ Guarda il trailer' }).click()
  await expect(titolo).toHaveCount(0)
  await expect.poll(() => riquadro.contentFrame().locator('html').evaluate(() => document.title)).toMatch(/seekTo,unMute,playVideo$/)
  // Esc torna alla scheda.
  await page.keyboard.press('Escape')
  await expect(titolo).toBeVisible()
  // Fermato, non riparte: è una scelta che si ricorda anche sulla scheda dopo.
  await page.getByRole('button', { name: 'Trailer in sottofondo' }).click()
  await expect(riquadro).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Trailer in sottofondo' })).toHaveAttribute('aria-pressed', 'false')
  await page.waitForTimeout(3200)
  await expect(riquadro).toHaveCount(0)
})

test('sul telefono il trailer non parte da solo', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockTmdb(page, {
    detailOf: () => movieDetail(348, 'Alien', { videos: { results: [{ key: 'trailer-alien', site: 'YouTube', type: 'Trailer', official: true }] } }),
  })
  await mockSupabase(page)
  await page.goto('/title/movie/348')
  await expect(page.getByRole('heading', { level: 1, name: 'Alien' })).toBeVisible()
  await page.waitForTimeout(3200)
  await expect(page.locator('iframe[src*="youtube-nocookie.com"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Trailer in sottofondo' })).toHaveCount(0)
  // E sotto c'è il riquadro di sempre, da far partire.
  await expect(page.getByRole('img', { name: 'Trailer' })).toBeVisible()
})
