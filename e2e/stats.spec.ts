import { test, expect } from '@playwright/test'
import { mockTmdb, mockSupabase, signIn, E2E_USER, TMDB_PROXY, tmdbRequest } from './support/mocks'
import { movieDetail } from './support/fixtures'

// Le statistiche devono dire la verità: i totali non possono fermarsi alla
// prima pagina di righe, e le ore non possono ignorare le serie — che per molti
// sono la maggior parte del tempo passato a guardare.

function titolo(tmdbId: number, mediaType: 'movie' | 'tv', title: string) {
  return {
    id: `t-${mediaType}-${tmdbId}`,
    user_id: E2E_USER.id,
    tmdb_id: tmdbId,
    media_type: mediaType,
    title,
    poster_path: '/p.jpg',
    status: 'watched',
    is_favorite: false,
    personal_rating: 4,
    notes: null,
    watched_at: '2026-03-01T00:00:00Z',
    genre_ids: [18],
    rewatch: false,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  }
}

function episodio(tvId: number, season: number, ep: number) {
  return {
    id: `e-${tvId}-${season}-${ep}`,
    user_id: E2E_USER.id,
    tv_id: tvId,
    season_number: season,
    episode_number: ep,
    watched_at: '2026-03-01T00:00:00Z',
  }
}

test.beforeEach(async ({ page }) => {
  await signIn(page)
})

test('le ore contano anche le serie, non solo i film', async ({ page }) => {
  // Un film da 120 minuti + 4 episodi da 60: 2h di film e 4h di serie.
  await mockTmdb(page, {
    detail: movieDetail(1, 'Un film', { runtime: 120, episode_run_time: [60] }),
  })
  await mockSupabase(page, {
    user_titles: [titolo(1, 'movie', 'Un film'), titolo(2, 'tv', 'Una serie')],
    user_episodes: [
      episodio(2, 1, 1),
      episodio(2, 1, 2),
      episodio(2, 1, 3),
      episodio(2, 1, 4),
    ],
  })

  await page.goto('/statistiche')

  await expect(page.getByText('Ore guardate')).toBeVisible()
  // Il dettaglio finto vale per ogni id: 120 minuti a testa, quindi il film
  // porta 2h e i 4 episodi 8h. Ciò che conta è che le serie NON valgano zero.
  // Le ore delle serie arrivano dopo quelle dei film: si aspetta il valore
  // finale invece di leggere il testo una volta sola, che sotto carico poteva
  // cogliere l'istante intermedio «0h di serie» e fallire a caso.
  await expect(page.getByText(/h di film · [1-9]\d*h di serie/)).toBeVisible()
})

test('la sezione "Quando guardi" riassume il diario', async ({ page }) => {
  await mockTmdb(page, { detail: movieDetail(1, 'Un film', { runtime: 100 }) })
  await mockSupabase(page, {
    user_titles: [titolo(1, 'movie', 'Un film')],
    user_diary: [
      {
        id: 'd1',
        user_id: E2E_USER.id,
        tmdb_id: 1,
        media_type: 'movie',
        title: 'Un film',
        poster_path: '/p.jpg',
        watched_on: '2026-03-02',
        rating: 4,
        note: null,
        created_at: '2026-03-02T00:00:00Z',
      },
    ],
  })

  await page.goto('/statistiche')

  await expect(page.getByText('📆 Quando guardi')).toBeVisible()
  // I giorni di fila ora hanno una sezione loro (diario ed episodi insieme).
  await expect(page.getByRole('region', { name: '🔥 I giorni di fila' })).toBeVisible()
  // Dodici colonne, una per mese: anche i mesi vuoti devono esserci.
  await expect(page.getByTitle(/^Gen: /)).toBeVisible()
  await expect(page.getByTitle(/^Dic: /)).toBeVisible()
})

function voceDiario(tmdbId: number, watchedOn: string, rating: number | null) {
  return {
    id: `d-${tmdbId}`,
    user_id: E2E_USER.id,
    tmdb_id: tmdbId,
    media_type: 'movie',
    title: `Film ${tmdbId}`,
    poster_path: '/p.jpg',
    watched_on: watchedOn,
    rating,
    note: null,
    created_at: `${watchedOn}T00:00:00Z`,
  }
}

test('giorni di fila, confronto con l’anno prima e scoperte, dal diario', async ({ page }) => {
  // «Quest'anno» e «di fila» dipendono da oggi: si ferma l'orologio.
  await page.clock.setFixedTime(new Date('2026-06-15T12:00:00'))
  const regista = (nome: string) => ({ credits: { cast: [], crew: [{ id: 1, name: nome, job: 'Director' }] } })
  // Ogni film dura 118 minuti (il dettaglio finto); i film 1 e 2 sono di una
  // regista mai vista prima, il 3 e il 4 di uno già visto l'anno scorso.
  await mockTmdb(page, {
    detailOf: (_tipo, id) => movieDetail(id, `Film ${id}`, regista(id <= 2 ? 'Regista Nuova' : 'Regista Nota')),
  })
  await mockSupabase(page, {
    user_titles: [],
    user_diary: [
      voceDiario(1, '2026-06-13', 4),
      voceDiario(2, '2026-06-14', 4),
      voceDiario(3, '2026-06-15', 3),
      voceDiario(4, '2025-03-01', 4),
      // Dopo il 15 giugno: l'anno scorso non conta, il confronto è alla pari.
      voceDiario(5, '2025-09-01', 1),
    ],
  })

  await page.goto('/statistiche')

  const fila = page.getByRole('region', { name: '🔥 I giorni di fila' })
  await expect(fila).toContainText('Il record è questo: 3 giorni, e continua.')

  const confronto = page.getByRole('region', { name: "⚖️ Rispetto all'anno prima" })
  await expect(confronto).toContainText('al 15 giugno')
  await expect(confronto.getByRole('listitem').filter({ hasText: 'visioni' })).toHaveText('+2 visioni')
  // 3,67 contro 4: «più basso di 0,3», con la virgola.
  await expect(confronto.getByRole('listitem').filter({ hasText: 'voto medio' })).toHaveText('voto medio più basso di 0,3')
  // Le ore arrivano coi dettagli dei film: 3 × 118 minuti contro 118.
  await expect(confronto.getByRole('listitem').filter({ hasText: 'ore' })).toHaveText('+4 ore')

  const scoperte = page.getByRole('region', { name: '✨ Scoperte' })
  await expect(scoperte).toContainText('Regista Nuova')
  await expect(scoperte).toContainText('2 titoli')
  await expect(scoperte).not.toContainText('Regista Nota')
})

test('la pagina regge una collezione vuota senza rompersi', async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page, { user_titles: [] })

  await page.goto('/statistiche')
  await expect(page.getByText(/Ancora niente da analizzare/)).toBeVisible()
})

test('la pagina compare subito e si riempie mentre analizza', async ({ page }) => {
  // Il problema che questo test blocca: con una collezione grande la pagina
  // restava bianca finché OGNI titolo non era stato letto da TMDB.
  const titoli = Array.from({ length: 40 }, (_, i) => titolo(1000 + i, 'movie', `Film ${i}`))
  await mockSupabase(page, { user_titles: titoli })

  // TMDB risponde lentamente: se la pagina aspettasse tutti i titoli, qui non
  // si vedrebbe niente per parecchi secondi.
  await page.route(TMDB_PROXY, async (route) => {
    const { path } = tmdbRequest(route)
    if (!/^\/movie\/\d+$/.test(path)) return route.fallback()
    await new Promise((r) => setTimeout(r, 300))
    return route.fulfill({
      json: { id: 1, genres: [], runtime: 100, release_date: '2020-01-01', credits: { cast: [], crew: [] } },
    })
  })

  await page.goto('/statistiche')

  // I conteggi che non dipendono da TMDB ci sono quasi subito…
  await expect(page.getByText('Film visti')).toBeVisible({ timeout: 5000 })
  await expect(page.getByText('40', { exact: true }).first()).toBeVisible()
  // …e l'avanzamento è dichiarato invece di lasciare l'utente al buio.
  await expect(page.getByText(/Sto analizzando i tuoi titoli/)).toBeVisible()
})

test('anime e cartoni hanno i loro totali, anche quelli salvati come serie', async ({ page }) => {
  // Konosuba e Gumball arrivano dal catalogo come «tv»: genere Animazione e
  // lingua originale dicono quale dei due sono.
  await mockTmdb(page, {
    detailOf: (tipo, id) =>
      tipo === 'tv' && id === 65844 ? movieDetail(id, 'Konosuba', { genres: [{ id: 16, name: 'Animazione' }], original_language: 'ja' })
        : tipo === 'tv' && id === 37606 ? movieDetail(id, 'Gumball', { genres: [{ id: 16, name: 'Animazione' }], original_language: 'en' })
        : movieDetail(id, `Titolo ${id}`, { genres: [{ id: 18, name: 'Dramma' }] }),
  })
  await mockSupabase(page, {
    user_titles: [
      titolo(1, 'movie', 'Un film'),
      titolo(1396, 'tv', 'Breaking Bad'),
      titolo(65844, 'tv', 'Konosuba'),
      titolo(37606, 'tv', 'Lo straordinario mondo di Gumball'),
    ],
  })

  await page.goto('/statistiche')

  const scheda = (etichetta: string) => page.locator('div', { has: page.getByText(etichetta, { exact: true }) }).last()
  await expect(scheda('Anime visti')).toContainText('1')
  await expect(scheda('Cartoni visti')).toContainText('1')
  await expect(scheda('Serie viste')).toContainText('1')
  await expect(scheda('Film visti')).toContainText('1')
})
