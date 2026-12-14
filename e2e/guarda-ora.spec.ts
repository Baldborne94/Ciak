import { test, expect } from '@playwright/test'
import { mockTmdb, mockSupabase, mockAiApi, signIn, E2E_USER } from './support/mocks'
import { movieDetail } from './support/fixtures'

// «▶ Guarda ora»: dai titoli dell'archivio ai loro file nella videoteca. Il
// pulsante c'è solo per i titoli che hanno un file, e porta al lettore.

function voce(over: Record<string, unknown>) {
  return {
    id: `s-${over.drive_file_id}`,
    user_id: E2E_USER.id,
    nome_file: null,
    poster_path: null,
    stagione: null,
    episodio: null,
    abbinato_a_mano: false,
    posizione: 0,
    durata: 5640,
    secondi_visti: 0,
    visto_il: null,
    ...over,
  }
}

function titolo(over: Record<string, unknown>) {
  return {
    user_id: E2E_USER.id,
    poster_path: '/p.jpg',
    status: 'to_watch',
    is_favorite: false,
    personal_rating: null,
    genre_ids: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...over,
  }
}

const SONG = voce({
  drive_file_id: 'loc-song-of-the-sea',
  nome_file: 'Song.of.the.Sea.2014.1080p.mp4',
  tmdb_id: 110416,
  media_type: 'movie',
  titolo: 'Song of the Sea',
  posizione: 1345,
})

test.beforeEach(async ({ page }) => {
  await signIn(page)
  await mockAiApi(page)
  // Una videoteca c'è: la cartella dei film è collegata (i pulsanti «Guarda»
  // compaiono solo allora).
  await page.addInitScript(() => localStorage.setItem('ciak:cartella', 'Ciak'))
})

test('nella scheda di un film che è nella videoteca c’è «Riprendi» e porta al lettore', async ({ page }) => {
  await mockTmdb(page, { detail: movieDetail(110416, 'Song of the Sea') })
  await mockSupabase(page, { user_streaming: [SONG] })

  await page.goto('/title/movie/110416')
  const pulsante = page.getByRole('link', { name: '▶ Riprendi da 22:20' })
  await expect(pulsante).toHaveAttribute('href', '/streaming/loc-song-of-the-sea')
  await pulsante.click()
  await expect(page).toHaveURL(/\/streaming\/loc-song-of-the-sea$/)
  await expect(page.getByRole('heading', { name: 'Song of the Sea' })).toBeVisible()
})

test('con più di mille file nella videoteca anche gli ultimi aggiunti hanno il pulsante', async ({ page }) => {
  // Supabase restituisce al massimo mille righe per richiesta, senza dire che
  // ne ha tagliate: «Il settimo sigillo», appena convertito e quindi in fondo,
  // spariva dalla videoteca letta dalla scheda del film.
  const episodi = Array.from({ length: 1000 }, (_, i) =>
    voce({ drive_file_id: `loc-episodio-${i}`, tmdb_id: 2190, media_type: 'tv', titolo: 'South Park', stagione: 1 + Math.floor(i / 20), episodio: 1 + (i % 20) }),
  )
  const sigillo = voce({ drive_file_id: 'loc-sigillo-01', tmdb_id: 490, media_type: 'movie', titolo: 'Det sjunde inseglet' })
  await mockTmdb(page, { detail: movieDetail(490, 'Il settimo sigillo') })
  await mockSupabase(page, { user_streaming: [...episodi, sigillo] })

  await page.goto('/title/movie/490')
  await expect(page.getByRole('link', { name: '▶ Guarda ora' })).toHaveAttribute('href', '/streaming/loc-sigillo-01')
})

test('un titolo senza file nella videoteca non ha il pulsante', async ({ page }) => {
  await mockTmdb(page, { detail: movieDetail(550, 'Fight Club') })
  await mockSupabase(page, { user_streaming: [SONG] })

  await page.goto('/title/movie/550')
  await expect(page.getByRole('heading', { name: 'Fight Club' })).toBeVisible()
  await expect(page.getByRole('link', { name: /▶ (Guarda|Riprendi)/ })).toHaveCount(0)
})

test('in «Da vedere» il pulsante c’è solo sulle card dei titoli con un file', async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page, {
    user_titles: [
      titolo({ id: 't1', tmdb_id: 110416, media_type: 'movie', title: 'Song of the Sea' }),
      titolo({ id: 't2', tmdb_id: 550, media_type: 'movie', title: 'Fight Club' }),
    ],
    user_streaming: [{ ...SONG, posizione: 0 }],
  })

  await page.goto('/lists/watchlist')
  await expect(page.getByText('Fight Club')).toBeVisible()
  const pulsanti = page.getByRole('link', { name: '▶ Guarda ora' })
  await expect(pulsanti).toHaveCount(1)
  await expect(pulsanti).toHaveAttribute('href', '/streaming/loc-song-of-the-sea')
})

test('«Riprendi a guardare» porta dritto all’episodio da riprendere', async ({ page }) => {
  await mockTmdb(page, {
    detail: movieDetail(126308, 'Shōgun', {
      name: 'Shōgun',
      number_of_seasons: 1,
      number_of_episodes: 10,
      seasons: [{ id: 1, season_number: 1, episode_count: 10, name: 'Stagione 1', air_date: '2024-02-27' }],
    }),
  })
  const ep = (n: number) =>
    voce({ drive_file_id: `loc-shogun-000${n}`, tmdb_id: 126308, media_type: 'tv', titolo: 'Shōgun', stagione: 1, episodio: n, durata: 3600 })
  await mockSupabase(page, {
    user_titles: [titolo({ id: 't3', tmdb_id: 126308, media_type: 'tv', title: 'Shōgun', status: 'in_progress' })],
    // Visti i primi due episodi: si riprende dal terzo.
    user_episodes: [1, 2].map((n) => ({
      id: `e${n}`,
      user_id: E2E_USER.id,
      tv_id: 126308,
      season_number: 1,
      episode_number: n,
      watched_at: `2026-09-2${n}T20:00:00Z`,
    })),
    user_streaming: [ep(1), ep(2), ep(3), ep(4)],
  })

  await page.goto('/')
  const riprendi = page.locator('section', { hasText: 'Riprendi a guardare' }).first()
  await expect(riprendi.getByRole('link', { name: '▶ Guarda S1E3' })).toHaveAttribute('href', '/streaming/loc-shogun-0003')
})

test('riaprendo la Sala «Riprendi a guardare» c’è subito, com’era, anche se il database tarda', async ({ page }) => {
  // Serie e film a metà arrivano da Supabase (e i totali da TMDB): la fila
  // compariva dopo qualche secondo, a pagina già disegnata.
  await mockTmdb(page, {
    detail: movieDetail(126308, 'Shōgun', {
      name: 'Shōgun',
      number_of_seasons: 1,
      number_of_episodes: 10,
      seasons: [{ id: 1, season_number: 1, episode_count: 10, name: 'Stagione 1', air_date: '2024-02-27' }],
    }),
  })
  const ep = (n: number) =>
    voce({ drive_file_id: `loc-shogun-000${n}`, tmdb_id: 126308, media_type: 'tv', titolo: 'Shōgun', stagione: 1, episodio: n, durata: 3600 })
  await mockSupabase(page, {
    user_titles: [titolo({ id: 't3', tmdb_id: 126308, media_type: 'tv', title: 'Shōgun', status: 'in_progress' })],
    user_episodes: [1, 2].map((n) => ({ id: `e${n}`, user_id: E2E_USER.id, tv_id: 126308, season_number: 1, episode_number: n, watched_at: `2026-09-2${n}T20:00:00Z` })),
    user_streaming: [SONG, ep(1), ep(2), ep(3)],
    user_continua_tolti: [],
  })

  await page.goto('/')
  const fila = page.locator('section', { has: page.getByRole('heading', { name: /Riprendi a guardare/ }) })
  await expect(fila.getByRole('link', { name: '▶ Guarda S1E3' })).toBeVisible()
  await expect(fila.getByText('Song of the Sea')).toBeVisible()
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('ciak:riprendi:')))).toBe(true)

  // Ora il database non risponde più: la fila è quella dell'ultima volta.
  await page.route('**/rest/v1/user_episodes**', () => {})
  await page.route('**/rest/v1/user_streaming**', () => {})
  await page.reload()
  await expect(fila.getByRole('link', { name: '▶ Guarda S1E3' })).toHaveAttribute('href', '/streaming/loc-shogun-0003')
  await expect(fila.getByText('Song of the Sea')).toBeVisible()
})

test('sul telefono le schede di «Riprendi a guardare» e «Da vedere» non si accavallano', async ({ page }) => {
  // Sul telefono la casella della fila è larga 128 pixel e la scheda dentro
  // restava fissa a 160: ognuna finiva sotto la successiva, la ✕ di questa
  // sopra quella di prima.
  await page.setViewportSize({ width: 412, height: 900 })
  await mockTmdb(page)
  await mockSupabase(page, {
    user_streaming: [
      SONG,
      voce({ drive_file_id: 'loc-kells', tmdb_id: 26963, media_type: 'movie', titolo: 'The Secret of Kells', posizione: 1200 }),
      voce({ drive_file_id: 'loc-mandy', tmdb_id: 7, media_type: 'movie', titolo: 'Mandy', posizione: 1500 }),
    ],
    user_titles: [1, 2, 3].map((n) => titolo({ id: `t-${n}`, tmdb_id: 100 + n, media_type: 'movie', title: `Da vedere ${n}` })),
    user_continua_tolti: [],
  })

  await page.goto('/')
  for (const [fila, scheda] of [
    [/Riprendi a guardare/, /lasciato a metà/],
    [/Da vedere/, /^Da vedere \d/],
  ] as const) {
    const schede = page.locator('section', { has: page.getByRole('heading', { name: fila }) }).getByRole('link', { name: scheda })
    await expect(schede.nth(2)).toBeVisible()
    const scatole = await Promise.all([0, 1, 2].map((i) => schede.nth(i).boundingBox()))
    for (let i = 0; i < 2; i++) expect(scatole[i]!.x + scatole[i]!.width).toBeLessThanOrEqual(scatole[i + 1]!.x + 1)
  }
})

test('nella Sala un film lasciato a metà sta in «Riprendi a guardare», e il ✕ lo toglie anche dalla Cineteca', async ({ page }) => {
  // La Sala proponeva solo le serie del diario: un film fermato a metà nel
  // lettore si ritrovava solo entrando nella videoteca.
  await mockTmdb(page)
  const db = await mockSupabase(page, {
    user_streaming: [
      SONG,
      voce({ drive_file_id: 'loc-kells', tmdb_id: 26963, media_type: 'movie', titolo: 'The Secret of Kells', posizione: 30 }),
    ],
    user_titles: [titolo({ id: 't-1', tmdb_id: 101, media_type: 'movie', title: 'Midsommar' })],
    user_continua_tolti: [],
  })

  await page.goto('/')
  const fila = page.locator('section', { has: page.getByRole('heading', { name: /Riprendi a guardare/ }) })
  await expect(fila.getByText('Song of the Sea')).toBeVisible()
  // È la prima fila della Sala, come sulle piattaforme di streaming: prima
  // stava sotto «Da vedere», «Visti di recente» e «Scegli per me».
  await expect(page.getByRole('heading', { name: /Da vedere/ })).toBeVisible()
  const titoli = await page.getByRole('heading', { level: 2 }).allTextContents()
  expect(titoli.findIndex((t) => t.includes('Riprendi a guardare'))).toBeLessThan(titoli.findIndex((t) => t.includes('Da vedere')))
  // Appena aperto non è «a metà».
  await expect(fila.getByText('The Secret of Kells')).toHaveCount(0)
  await expect(fila.getByRole('link', { name: '▶ Riprendi da 22:20' })).toHaveAttribute('href', '/streaming/loc-song-of-the-sea')

  await fila.getByRole('button', { name: 'Togli Song of the Sea da Riprendi a guardare' }).click()
  await expect(page.getByRole('heading', { name: /Riprendi a guardare/ })).toHaveCount(0)
  // Lo stesso elenco dei tolti della Cineteca e della vetrina della videoteca.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ciak:continua-tolti') ?? '{}'))).toHaveProperty('loc-song-of-the-sea')
  // E sta nell'account: gli altri dispositivi lo sanno.
  await expect.poll(() => (db.tables.user_continua_tolti ?? []).map((r) => (r as { chiave: string }).chiave)).toEqual(['loc-song-of-the-sea'])
})

test('tolto da «Riprendi a guardare» su un altro dispositivo, qui non c’è', async ({ page }) => {
  // Il ✕ era una scelta del dispositivo: tolto dal PC, sul telefono restava.
  await mockTmdb(page)
  await mockSupabase(page, {
    user_streaming: [SONG],
    user_continua_tolti: [{ id: 'ct-1', user_id: E2E_USER.id, chiave: 'loc-song-of-the-sea', quando: '' }],
    user_titles: [titolo({ id: 't-1', tmdb_id: 101, media_type: 'movie', title: 'Midsommar' })],
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Da vedere/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Riprendi a guardare/ })).toHaveCount(0)
})
