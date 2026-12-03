import { test, expect } from '@playwright/test'
import { mockTmdb, mockSupabase, mockAiApi, signIn, E2E_USER } from './support/mocks'
import { movie, tv } from './support/fixtures'

// «I più belli che ti mancano»: la classifica di TMDB meno il tuo archivio.
// La sottrazione È la funzione — senza, sarebbe la stessa lista che vede
// chiunque, con dentro i film che hai già visto.

function inArchivio(tmdbId: number, title: string, over: Record<string, unknown> = {}) {
  return {
    id: `t-${tmdbId}`, user_id: E2E_USER.id, tmdb_id: tmdbId, media_type: 'movie',
    title, poster_path: '/p.jpg', status: 'watched', is_favorite: false,
    personal_rating: 5, genre_ids: [18], watched_at: '2026-01-01T00:00:00Z',
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', ...over,
  }
}

test.beforeEach(async ({ page }) => {
  await signIn(page)
  await mockAiApi(page)
})

test('mostra i più votati togliendo quelli che hai già', async ({ page }) => {
  await mockTmdb(page, {
    discover: () => [movie(101, 'Il Padrino'), movie(102, 'Quarto Potere')],
  })
  await mockSupabase(page, { user_titles: [inArchivio(101, 'Il Padrino')] })

  await page.goto('/da-recuperare')

  await expect(page.getByText('Quarto Potere').first()).toBeVisible()
  // Quello già visto non compare: è il senso della pagina.
  await expect(page.getByText('Il Padrino')).toHaveCount(0)
})

test('anche un anime già visto viene tolto, benché TMDB lo chiami «tv»', async ({ page }) => {
  // La riga in archivio dice `anime`, il risultato di TMDB dice `tv`: senza la
  // traduzione le due chiavi non si incontrano e il titolo tornerebbe fra i
  // suggerimenti.
  await mockTmdb(page, {
    // Fixture `tv`, non `movie`: è ciò che /discover/tv restituisce davvero, e
    // il tipo del risultato è metà della verifica.
    // Due titoli, perché il secondo prova che la lista si è DAVVERO resa: senza,
    // «Cowboy Bebop non c'è» sarebbe vero anche a pagina ancora vuota, e il test
    // passerebbe pur con la traduzione rotta.
    discover: () => [tv(201, 'Cowboy Bebop'), tv(202, 'Serial Experiments Lain')],
  })
  await mockSupabase(page, {
    user_titles: [inArchivio(201, 'Cowboy Bebop', { media_type: 'anime' })],
  })

  await page.goto('/da-recuperare')
  await page.getByRole('button', { name: 'Serie TV' }).click()

  await expect(page.getByText('Serial Experiments Lain').first()).toBeVisible()
  await expect(page.getByText('Cowboy Bebop')).toHaveCount(0)
})

test('la prima riga della griglia carica le locandine subito, non pigre', async ({ page }) => {
  // Perché la Sala «ci mette a caricare le locandine»: con loading=lazy il
  // browser scarica anche le immagini già a schermo a bassa priorità e dopo il
  // layout. La prima riga (fino a 5) va invece caricata subito e ad alta
  // priorità; il resto resta pigro per non scaricare tutta la lista.
  const items = Array.from({ length: 6 }, (_, i) => movie(300 + i, `Recupero ${i + 1}`))
  await mockTmdb(page, { discover: () => items })
  await mockSupabase(page, { user_titles: [] })

  await page.goto('/da-recuperare')

  const prima = page.getByAltText('Recupero 1')
  await expect(prima).toBeVisible()
  await expect(prima).toHaveAttribute('loading', 'eager')
  await expect(prima).toHaveAttribute('fetchpriority', 'high')
  // La sesta card (seconda riga, su griglia a 5 colonne) resta pigra.
  await expect(page.getByAltText('Recupero 6')).toHaveAttribute('loading', 'lazy')
})

test('quando non resta niente lo dice, invece di lasciare la pagina vuota', async ({ page }) => {
  await mockTmdb(page, { discover: () => [movie(101, 'Il Padrino')] })
  await mockSupabase(page, { user_titles: [inArchivio(101, 'Il Padrino')] })

  await page.goto('/da-recuperare')

  await expect(page.getByText('Li hai visti tutti')).toBeVisible()
})

test('la soglia dei voti arriva davvero a TMDB', async ({ page }) => {
  // Senza soglia, ordinare per voto medio mette in cima i film con nove voti a
  // dieci: cortometraggi sconosciuti, non capolavori.
  const viste: string[] = []
  const calls = await mockTmdb(page, { discover: () => [movie(101, 'Il Padrino')] })
  await mockSupabase(page, { user_titles: [] })
  await page.route('**/api/tmdb*', async (route) => {
    const p = new URL(route.request().url()).searchParams
    if (p.get('path')?.startsWith('/discover/')) {
      viste.push(p.get('vote_count.gte') ?? '')
    }
    await route.fallback()
  })

  await page.goto('/da-recuperare')
  await expect(page.getByText('Il Padrino').first()).toBeVisible()
  await page.getByLabel('Selezione').selectOption({ label: 'Solo i celebrati' })

  await expect.poll(() => viste).toContain('3000')
  expect(calls.discover.at(-1)?.sortBy).toBe('vote_average.desc')
})

test('un film messo in lista ma non ancora visto resta fra quelli che mancano, col suo segno', async ({ page }) => {
  await mockTmdb(page, {
    discover: () => [movie(101, 'Il Padrino'), movie(102, 'Quarto Potere')],
  })
  await mockSupabase(page, {
    user_titles: [inArchivio(101, 'Il Padrino'), inArchivio(102, 'Quarto Potere', { status: 'to_watch', watched_at: null })],
  })

  await page.goto('/da-recuperare')

  await expect(page.getByAltText('Quarto Potere')).toBeVisible()
  await expect(page.getByText('🎟️ In lista')).toHaveCount(1)
  await expect(page.getByText('Il Padrino')).toHaveCount(0)
})

test('sotto il titolo italiano c è l originale', async ({ page }) => {
  await mockTmdb(page, {
    discover: () => [movie(110420, 'La canzone del mare', { original_title: 'Song of the Sea' }), movie(872585, 'Oppenheimer')],
  })
  await mockSupabase(page, { user_titles: [] })

  await page.goto('/da-recuperare')

  await expect(page.getByText('Song of the Sea')).toBeVisible()
  // Uguale all'italiano: non si ripete.
  await expect(page.getByText('Oppenheimer', { exact: true })).toHaveCount(1)
})

test('i cartoni usano una soglia di voti alla loro scala', async ({ page }) => {
  // Con la soglia dei film (1000 voti) Samurai Jack e le Tartarughe Ninja,
  // che su TMDB ne hanno qualche centinaio, non comparivano mai.
  const viste: string[] = []
  await mockTmdb(page, { discover: () => [tv(2723, 'Samurai Jack')] })
  await mockSupabase(page, { user_titles: [] })
  await page.route('**/api/tmdb*', async (route) => {
    const p = new URL(route.request().url()).searchParams
    if (p.get('path') === '/discover/tv' && p.get('language') !== 'en-US') viste.push(p.get('vote_count.gte') ?? '')
    await route.fallback()
  })

  await page.goto('/da-recuperare')
  await page.getByRole('button', { name: 'Cartoni' }).click()
  await expect(page.getByAltText('Samurai Jack')).toBeVisible()
  await expect.poll(() => viste.at(-1)).toBe('150')

  await page.getByLabel('Selezione').selectOption({ label: 'Anche i meno noti' })
  await expect.poll(() => viste.at(-1)).toBe('30')
})

test('«Serie TV» non mescola anime e cartoni, che sulle card si chiamano col loro nome', async ({ page }) => {
  const senza: string[] = []
  await mockTmdb(page, { discover: () => [tv(46261, 'Konosuba', { genre_ids: [16, 35], original_language: 'ja' }), tv(1, 'The Rookie', { genre_ids: [80] })] })
  await mockSupabase(page, { user_titles: [] })
  await page.route('**/api/tmdb*', async (route) => {
    const p = new URL(route.request().url()).searchParams
    if (p.get('path') === '/discover/tv' && p.get('language') !== 'en-US') senza.push(p.get('without_genres') ?? '')
    await route.fallback()
  })

  await page.goto('/da-recuperare')
  await page.getByRole('button', { name: 'Serie TV' }).click()
  await expect.poll(() => senza.at(-1)).toBe('16')

  // Il finto TMDB non filtra: qui conta che la card dica cosa è.
  await expect(page.getByText(/^Anime · /)).toBeVisible()
  await expect(page.getByText(/^Serie TV · /)).toBeVisible()
})

test('sul telefono le locandine stanno tre per riga, non due', async ({ page }) => {
  // Con due per riga la pagina arrivava a oltre quattromila pixel.
  await page.setViewportSize({ width: 390, height: 844 })
  await mockTmdb(page, { discover: () => [movie(201, 'Uno'), movie(202, 'Due'), movie(203, 'Tre'), movie(204, 'Quattro')] })
  await mockSupabase(page, { user_titles: [] })
  await page.goto('/da-recuperare')
  const y = async (t: string) => (await page.getByRole('link', { name: new RegExp(t) }).first().boundingBox())!.y
  await expect(page.getByRole('link', { name: /Quattro/ }).first()).toBeVisible()
  // Sotto carico la griglia si ridispone ancora mentre si misura: si aspetta
  // che la prima riga sia ferma, con tre locandine.
  await expect.poll(async () => (await y('Tre')) === (await y('Uno')) && (await y('Quattro')) > (await y('Uno'))).toBe(true)
})
