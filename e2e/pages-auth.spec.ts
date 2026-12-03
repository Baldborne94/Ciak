import { test, expect, type Page } from '@playwright/test'
import { mockTmdb, mockSupabase, mockAiApi, signIn, E2E_USER, TMDB_PROXY, tmdbRequest } from './support/mocks'
import { movie, movieDetail, collectionDetail } from './support/fixtures'

// Ogni schermata che richiede il login. Come per quelle pubbliche, verifichiamo
// che si aprano davvero (non che rimandino al login) e che mostrino i dati
// dell'utente finto invece di uno stato d'errore.

async function expectNoCrash(page: Page) {
  await expect(page.getByText('Qualcosa è andato storto')).toHaveCount(0)
  await expect(page.getByText(/non disponibile/i)).toHaveCount(0)
}

// Riga di user_titles con i campi che le pagine si aspettano.
function userTitle(over: Record<string, unknown> = {}) {
  return {
    id: 'row-1',
    user_id: E2E_USER.id,
    tmdb_id: 550,
    media_type: 'movie',
    title: 'Fight Club',
    poster_path: '/p.jpg',
    status: 'watched',
    is_favorite: true,
    personal_rating: 4.5,
    notes: null,
    watched_at: '2025-03-01T00:00:00Z',
    genre_ids: [18],
    rewatch: false,
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
    ...over,
  }
}

test.beforeEach(async ({ page }) => {
  await signIn(page)
  await mockAiApi(page)
})

test('Preferiti — mostra i titoli amati con il voto', async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page, { user_titles: [userTitle()] })
  await page.goto('/favorites')

  await expect(page.getByRole('heading', { name: 'Preferiti' })).toBeVisible()
  await expect(page.getByText('Fight Club')).toBeVisible()
  await expectNoCrash(page)
})

test('Visti & Diario — elenca le visioni registrate', async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page, {
    user_diary: [
      {
        id: 'd1',
        user_id: E2E_USER.id,
        tmdb_id: 550,
        media_type: 'movie',
        title: 'Fight Club',
        poster_path: '/p.jpg',
        watched_on: '2025-03-01',
        rating: 4.5,
        note: 'Bellissimo',
        created_at: '2025-03-01T00:00:00Z',
      },
    ],
    user_titles: [userTitle()],
  })
  await page.goto('/diario')

  await expect(page.getByRole('heading', { name: 'Visti & Diario' })).toBeVisible()
  await expect(page.getByText('Fight Club').first()).toBeVisible()
  await expectNoCrash(page)
})

test('Statistiche — riassume la collezione', async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page, { user_titles: [userTitle()] })
  await page.goto('/statistiche')

  await expect(page.getByRole('heading', { name: 'Statistiche' })).toBeVisible()
  await expectNoCrash(page)
})

test('Profilo di gusto — costruito dai titoli visti', async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page, { user_titles: [userTitle()] })
  await page.goto('/profilo')

  await expect(page.getByRole('heading', { name: 'Profilo di gusto' })).toBeVisible()
  await expectNoCrash(page)
})

test('Liste personali — pagina delle raccolte', async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page, {
    user_lists: [
      {
        id: 'lista-1',
        user_id: E2E_USER.id,
        name: 'Neo-noir',
        description: 'I miei preferiti',
        is_public: false,
        created_at: '2025-01-01T00:00:00Z',
        updated_at: '2025-01-01T00:00:00Z',
      },
    ],
  })
  await page.goto('/liste')

  await expect(page.getByRole('heading', { name: 'Liste personali' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Neo-noir/ })).toBeVisible()
  await expectNoCrash(page)
})

test('Lista personale — apre una raccolta con i suoi titoli', async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page, {
    user_lists: [
      {
        id: 'lista-1',
        user_id: E2E_USER.id,
        name: 'Neo-noir',
        description: null,
        is_public: false,
        created_at: '2025-01-01T00:00:00Z',
        updated_at: '2025-01-01T00:00:00Z',
      },
    ],
    user_list_items: [
      {
        id: 'item-1',
        list_id: 'lista-1',
        user_id: E2E_USER.id,
        tmdb_id: 550,
        media_type: 'movie',
        title: 'Fight Club',
        poster_path: '/p.jpg',
        added_at: '2025-01-01T00:00:00Z',
      },
    ],
  })
  await page.goto('/liste/lista-1')

  await expect(page.getByRole('heading', { name: 'Neo-noir' })).toBeVisible()
  await expect(page.getByText('Fight Club')).toBeVisible()
  await expectNoCrash(page)
})

test('In arrivo — proposte di uscite future', async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page, { user_titles: [userTitle()] })
  await page.goto('/in-arrivo')

  await expect(page.getByRole('heading', { name: 'In arrivo per te' })).toBeVisible()
  await expectNoCrash(page)
})

test('Strumenti AI — le tre schede dell’assistente', async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page, { user_titles: [userTitle()] })
  await page.goto('/ai')

  await expect(page.getByRole('heading', { name: 'Il tuo assistente cinefilo' })).toBeVisible()
  await expectNoCrash(page)
})

test('In corso e Abbandonati — le altre due liste di stato', async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page, {
    user_titles: [userTitle({ status: 'in_progress', media_type: 'tv', title: 'Serie In Corso' })],
  })

  await page.goto('/lists/in-progress')
  // Il titolo della pagina è l'h1; "In corso" appare anche sul badge della card.
  await expect(page.getByRole('heading', { name: 'In corso', level: 1 })).toBeVisible()
  await expect(page.getByText('Serie In Corso')).toBeVisible()

  await page.goto('/lists/abandoned')
  await expect(page.getByRole('heading', { name: 'Abbandonato' })).toBeVisible()
  await expectNoCrash(page)
})

test('la watchlist si filtra per tipo e si riordina', async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page, {
    user_titles: [
      userTitle({ id: 'a', tmdb_id: 1, title: 'Un Film', media_type: 'movie', status: 'to_watch' }),
      userTitle({ id: 'b', tmdb_id: 2, title: 'Una Serie', media_type: 'tv', status: 'to_watch' }),
    ],
  })
  await page.goto('/lists/watchlist')

  await expect(page.getByText('Un Film')).toBeVisible()
  await expect(page.getByText('Una Serie')).toBeVisible()

  // Filtrando per "Film" la serie sparisce.
  await page.getByRole('button', { name: 'Film', exact: true }).click()
  await expect(page.getByText('Un Film')).toBeVisible()
  await expect(page.getByText('Una Serie')).toHaveCount(0)

  // E tornando su "Tutti" ricompare.
  await page.getByRole('button', { name: 'Tutti', exact: true }).click()
  await expect(page.getByText('Una Serie')).toBeVisible()
  await expectNoCrash(page)
})

test('la watchlist si può cercare per titolo', async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page, {
    user_titles: [
      userTitle({ id: 'a', tmdb_id: 1, title: 'Rooster Fighter', media_type: 'tv', status: 'to_watch' }),
      userTitle({ id: 'b', tmdb_id: 2, title: 'Sakamoto Days', media_type: 'tv', status: 'to_watch' }),
      userTitle({ id: 'c', tmdb_id: 3, title: 'Mr. Pickles', media_type: 'tv', status: 'to_watch' }),
    ],
  })
  await page.goto('/lists/watchlist')

  await expect(page.getByText('Sakamoto Days')).toBeVisible()

  // Cercando "sakamoto" resta solo quel titolo (ricerca senza maiuscole).
  await page.getByRole('searchbox', { name: 'Cerca nella lista' }).fill('sakamoto')
  await expect(page.getByText('Sakamoto Days')).toBeVisible()
  await expect(page.getByText('Rooster Fighter')).toHaveCount(0)
  await expect(page.getByText('Mr. Pickles')).toHaveCount(0)

  // Svuotando il campo tornano tutti.
  await page.getByRole('searchbox', { name: 'Cerca nella lista' }).fill('')
  await expect(page.getByText('Rooster Fighter')).toBeVisible()
  await expect(page.getByText('Mr. Pickles')).toBeVisible()
  await expectNoCrash(page)
})

test('la watchlist si cerca anche col titolo originale', async ({ page }) => {
  await mockTmdb(page)
  // In inglese TMDB risponde col titolo originale: è da lì che la lista lo
  // impara, perché user_titles salva solo quello italiano.
  await page.route(TMDB_PROXY, (route) => {
    const { path, params } = tmdbRequest(route)
    if (path === '/movie/110420' && params.get('language') === 'en-US') {
      return route.fulfill({ json: movieDetail(110420, 'Song of the Sea') })
    }
    return route.fallback()
  })
  await mockSupabase(page, {
    user_titles: [
      userTitle({ id: 'a', tmdb_id: 110420, title: 'La canzone del mare', status: 'to_watch' }),
      userTitle({ id: 'b', tmdb_id: 2, title: 'Sakamoto Days', media_type: 'tv', status: 'to_watch' }),
    ],
  })
  await page.goto('/lists/watchlist')
  await expect(page.getByText('La canzone del mare')).toBeVisible()

  await page.getByRole('searchbox', { name: 'Cerca nella lista' }).fill('song of the sea')
  await expect(page.getByText('La canzone del mare')).toBeVisible()
  await expect(page.getByText('Sakamoto Days')).toHaveCount(0)

  // Il titolo italiano continua a funzionare.
  await page.getByRole('searchbox', { name: 'Cerca nella lista' }).fill('la can')
  await expect(page.getByText('La canzone del mare')).toBeVisible()
  await expect(page.getByText('Sakamoto Days')).toHaveCount(0)
  await expectNoCrash(page)
})

test('nella watchlist si cerca dall’inizio delle parole, e si vede con quale titolo l’ha trovato', async ({ page }) => {
  // «long» mostrava «Insieme agli Dei» (in originale «Along with the Gods»)
  // e South Park senza dire perché.
  await mockTmdb(page)
  const inglesi: Record<string, string> = {
    '/movie/9473': 'South Park: Bigger, Longer & Uncut',
    '/movie/447993': 'Along with the Gods: The Two Worlds',
    '/movie/748783': 'Longlegs',
  }
  await page.route(TMDB_PROXY, (route) => {
    const { path, params } = tmdbRequest(route)
    if (inglesi[path] && params.get('language') === 'en-US') {
      return route.fulfill({ json: movieDetail(Number(path.split('/')[2]), inglesi[path]) })
    }
    return route.fallback()
  })
  await mockSupabase(page, {
    user_titles: [
      userTitle({ id: 'a', tmdb_id: 9473, title: 'South Park: Il film - Più grosso, più lungo & tutto intero', status: 'to_watch' }),
      userTitle({ id: 'b', tmdb_id: 447993, title: 'Insieme agli Dei: I Due Mondi', status: 'to_watch' }),
      userTitle({ id: 'c', tmdb_id: 748783, title: 'Longlegs', status: 'to_watch' }),
    ],
  })
  await page.goto('/lists/watchlist')
  await expect(page.getByText('Insieme agli Dei: I Due Mondi')).toBeVisible()

  await page.getByRole('searchbox', { name: 'Cerca nella lista' }).fill('long')
  await expect(page.getByText('Longlegs', { exact: true })).toBeVisible()
  await expect(page.getByText('Insieme agli Dei: I Due Mondi')).toHaveCount(0)
  // South Park c'è per il suo titolo originale, e lo dice.
  await expect(page.getByText('«South Park: Bigger, Longer & Uncut»')).toBeVisible()
  // Longlegs risponde col suo nome: nessuna riga in più.
  await expect(page.getByText('«Longlegs»')).toHaveCount(0)
  await expectNoCrash(page)
})

test('la watchlist si filtra per genere, anno, lingua e voto, come la ricerca', async ({ page }) => {
  // Anno, lingua e voto arrivano da TMDB (la riga salva solo i generi).
  await mockTmdb(page, {
    detailOf: (_tipo, id) =>
      ({
        1: movieDetail(1, 'Train to Busan', { release_date: '2016-07-20', original_language: 'ko', vote_average: 7.8 }),
        2: movieDetail(2, 'Il tempo delle mele', { release_date: '1980-12-17', original_language: 'fr', vote_average: 6.6 }),
        3: movieDetail(3, 'Parasite', { release_date: '2019-05-30', original_language: 'ko', vote_average: 8.5 }),
      })[id],
  })
  await mockSupabase(page, {
    user_titles: [
      userTitle({ id: 'a', tmdb_id: 1, title: 'Train to Busan', status: 'to_watch', genre_ids: [27, 28] }),
      userTitle({ id: 'b', tmdb_id: 2, title: 'Il tempo delle mele', status: 'to_watch', genre_ids: [35, 10749] }),
      userTitle({ id: 'c', tmdb_id: 3, title: 'Parasite', status: 'to_watch', genre_ids: [35, 53] }),
    ],
  })
  await page.goto('/lists/watchlist')
  await expect(page.getByText('Parasite')).toBeVisible()

  // Genere: solo quelli dei titoli della lista, col loro numero.
  await page.getByRole('combobox', { name: 'Filtra per genere' }).selectOption({ label: 'Commedia (2)' })
  await expect(page.getByText('Train to Busan')).toHaveCount(0)
  await expect(page.getByText('Il tempo delle mele')).toBeVisible()
  await expect(page.getByText('Parasite')).toBeVisible()

  // Con la lingua originale resta il coreano.
  await page.getByRole('combobox', { name: 'Filtra per lingua' }).selectOption({ label: 'Coreano (2)' })
  await expect(page.getByText('Il tempo delle mele')).toHaveCount(0)
  await expect(page.getByText('Parasite')).toBeVisible()

  // Azzerati i filtri, si filtra per anno e per voto.
  await page.getByRole('button', { name: '✕ Azzera' }).click()
  await page.getByRole('combobox', { name: 'Filtra per anno' }).selectOption('2016')
  await expect(page.getByText('Train to Busan')).toBeVisible()
  await expect(page.getByText('Parasite')).toHaveCount(0)
  await page.getByRole('button', { name: '✕ Azzera' }).click()
  await page.getByRole('slider', { name: 'Voto minimo' }).fill('8')
  await expect(page.getByText('Parasite')).toBeVisible()
  await expect(page.getByText('Train to Busan')).toHaveCount(0)
  await expect(page.getByText('Il tempo delle mele')).toHaveCount(0)
  await expectNoCrash(page)
})

// ── La Sala mostra la tua roba ────────────────────────────────────────────
// Mostrava solo sezioni "extra" — un suggerimento casuale, le saghe da finire,
// i ricordi — tutte condizionali e tutte capaci di essere vuote insieme: con
// sei titoli in archivio si apriva praticamente vuota.

test('al computer le pagine interne hanno «← Indietro», che torna da dove si veniva', async ({ page }) => {
  // C'era solo sul telefono; al computer restava un «← Torna alla ricerca» in
  // fondo alla scheda, che portava alla ricerca anche arrivando dalla Sala.
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page)
  await mockAiApi(page)
  await mockTmdb(page)
  await mockSupabase(page, {
    user_titles: [{
      id: 't-1', user_id: E2E_USER.id, tmdb_id: 101, media_type: 'movie', title: 'Midsommar',
      poster_path: '/p.jpg', status: 'to_watch', is_favorite: false, personal_rating: null,
      created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
    }],
  })

  await page.goto('/')
  await page.locator('section', { hasText: 'Da vedere' }).first().getByRole('link', { name: /Midsommar/ }).first().click()
  await expect(page).toHaveURL(/\/title\/movie\/101$/)
  await expect(page.getByRole('link', { name: /Torna alla ricerca/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Torna alla pagina di prima' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: /al cinema/ })).toBeVisible()
})

test('la Sala mostra la watchlist e gli ultimi visti', async ({ page }) => {
  await signIn(page)
  await mockAiApi(page)
  await mockTmdb(page)
  await mockSupabase(page, {
    user_titles: [
      {
        id: 't-1', user_id: E2E_USER.id, tmdb_id: 101, media_type: 'movie', title: 'Midsommar',
        poster_path: '/p.jpg', status: 'to_watch', is_favorite: false, personal_rating: null,
        created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 't-2', user_id: E2E_USER.id, tmdb_id: 102, media_type: 'movie', title: 'Hereditary',
        poster_path: '/p.jpg', status: 'watched', is_favorite: false, personal_rating: 5,
        watched_at: '2026-08-20T00:00:00Z',
        created_at: '2026-01-01T00:00:00Z', updated_at: '2026-08-20T00:00:00Z',
      },
    ],
  })

  await page.goto('/')

  // Quello che hai in lista, e quello che hai appena visto: entrambi in chiaro,
  // senza dover navigare altrove.
  const daVedere = page.locator('section', { hasText: 'Da vedere' }).first()
  await expect(daVedere.getByText('Midsommar')).toBeVisible()
  const visti = page.locator('section', { hasText: 'Visti di recente' }).first()
  await expect(visti.getByText('Hereditary')).toBeVisible()
})

test('"Continua la saga" propone il primo capitolo non visto, non salta chi è in watchlist', async ({
  page,
}) => {
  // Il bug: avendo visto il capitolo 1 e con il 2 già in «Da vedere», la Sala
  // proponeva il 3 — perché scartava tutto ciò che era in collezione, watchlist
  // compresa. Ora si basa sui soli "visti", quindi punta al 2, che è il prossimo
  // da guardare davvero.
  await mockAiApi(page)
  await mockTmdb(page, {
    // Il film visto appartiene alla collezione 900.
    detail: movieDetail(700, 'Hellraiser', { belongs_to_collection: { id: 900 } }),
    collection: collectionDetail(900, {
      name: 'Hellraiser Collection',
      parts: [
        movie(700, 'Hellraiser', { release_date: '1987-09-11' }),
        movie(701, 'Hellbound: Hellraiser II', { release_date: '1988-12-23' }),
        movie(702, 'Hellraiser III', { release_date: '1992-09-11' }),
      ],
    }),
  })
  await mockSupabase(page, {
    user_titles: [
      {
        id: 'h-1', user_id: E2E_USER.id, tmdb_id: 700, media_type: 'movie', title: 'Hellraiser',
        poster_path: '/p.jpg', status: 'watched', is_favorite: false, personal_rating: null,
        watched_at: '2026-08-01T00:00:00Z',
        created_at: '2026-01-01T00:00:00Z', updated_at: '2026-08-01T00:00:00Z',
      },
      {
        id: 'h-2', user_id: E2E_USER.id, tmdb_id: 701, media_type: 'movie',
        title: 'Hellbound: Hellraiser II',
        poster_path: '/p.jpg', status: 'to_watch', is_favorite: false, personal_rating: null,
        created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
      },
    ],
  })

  await page.goto('/')

  const saga = page.locator('section', { hasText: 'Continua la saga' }).first()
  await expect(saga.getByText('Hellbound: Hellraiser II')).toBeVisible()
  // Non deve saltare al capitolo 3 scavalcando il 2 ancora da vedere.
  await expect(page.getByText('Hellraiser III')).toHaveCount(0)
})

test('"Continua la saga" non propone un capitolo visto, anche con più di 1000 film visti', async ({ page }) => {
  // Il re leone (1994), segnato come visto anni fa, tornava fra le saghe da
  // continuare: i visti si leggevano senza pagine, e Supabase ne restituisce al
  // più 1000, i più recenti. Quelli più vecchi per Ciak non erano visti.
  await mockAiApi(page)
  await mockTmdb(page, {
    detail: movieDetail(11430, 'Il re leone 3', { belongs_to_collection: { id: 94032 } }),
    collection: collectionDetail(94032, {
      name: 'Il re leone - Collezione',
      parts: [
        movie(8587, 'Il re leone', { release_date: '1994-06-23' }),
        movie(9732, 'Il re leone II - Il regno di Simba', { release_date: '1998-10-27' }),
        movie(11430, 'Il re leone 3 - Hakuna Matata', { release_date: '2004-02-10' }),
        movie(762509, 'Mufasa: Il re leone', { release_date: '2024-12-18' }),
      ],
    }),
  })
  const visto = (id: string, tmdb_id: number, title: string, quando: string) => ({
    id, user_id: E2E_USER.id, tmdb_id, media_type: 'movie', title, poster_path: '/p.jpg', status: 'watched',
    is_favorite: false, personal_rating: null, watched_at: quando, created_at: quando, updated_at: quando,
  })
  await mockSupabase(page, {
    user_titles: [
      visto('r-3', 11430, 'Il re leone 3 - Hakuna Matata', '2026-10-01T00:00:00Z'),
      visto('r-2', 9732, 'Il re leone II - Il regno di Simba', '2026-09-30T00:00:00Z'),
      ...Array.from({ length: 1100 }, (_, i) => visto(`f-${i}`, 50_000 + i, `Riempitivo ${i}`, '2025-01-01T00:00:00Z')),
      visto('r-1', 8587, 'Il re leone', '2020-01-01T00:00:00Z'),
    ],
  })

  await page.goto('/')
  // Il prossimo da vedere è Mufasa: i tre film del 1994–2004 sono tutti visti.
  const saga = page.locator('section', { hasText: 'Continua la saga' }).first()
  await expect(saga.getByText('Mufasa: Il re leone')).toBeVisible()
  await expect(saga.getByText('Il re leone', { exact: true })).toHaveCount(0)
})

test('una serie segnata "In corso" a mano compare in "Riprendi a guardare"', async ({ page }) => {
  // Il bug: «Riprendi a guardare» si costruiva solo dagli episodi tracciati,
  // quindi una serie messa "In corso" col pulsante (senza episodi registrati)
  // non compariva in Sala. Ora c'è, e riparte dal primo episodio.
  await signIn(page)
  await mockAiApi(page)
  await mockTmdb(page, {
    detail: movieDetail(900, 'Scavengers Reign', {
      number_of_seasons: 1,
      number_of_episodes: 12,
      seasons: [{ id: 1, season_number: 1, episode_count: 12, name: 'Stagione 1', air_date: '2023-10-19' }],
    }),
  })
  await mockSupabase(page, {
    user_titles: [
      {
        id: 's-1', user_id: E2E_USER.id, tmdb_id: 900, media_type: 'tv', title: 'Scavengers Reign',
        poster_path: '/p.jpg', status: 'in_progress', is_favorite: false, personal_rating: null,
        created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
      },
    ],
    // Nessuna riga in user_episodes: la serie è "In corso" solo per il pulsante.
    user_episodes: [],
  })

  await page.goto('/')

  const riprendi = page.locator('section', { hasText: 'Riprendi a guardare' }).first()
  await expect(riprendi.getByText('Scavengers Reign')).toBeVisible()
  // Riparte dall'inizio, dato che nessun episodio è ancora registrato.
  await expect(riprendi.getByText(/S1\s*·\s*E1/)).toBeVisible()
})

test('«Riprendi a guardare» non nasconde una serie "In corso" dietro molte serie finite', async ({
  page,
}) => {
  // Il bug: le serie "In corso" a mano venivano messe IN CODA e poi il limite
  // tagliava la lista PRIMA di scoprire quali serie con episodi erano già finite
  // (occupano uno slot ma poi spariscono). Con abbastanza serie viste, quella
  // "In corso" restava fuori — è quello che succedeva a Scavengers Reign.
  await signIn(page)
  await mockAiApi(page)
  // Tutte le serie condividono lo stesso dettaglio: 1 stagione da 3 episodi.
  await mockTmdb(page, {
    detail: movieDetail(900, 'Scavengers Reign', {
      number_of_seasons: 1,
      number_of_episodes: 3,
      seasons: [{ id: 1, season_number: 1, episode_count: 3, name: 'Stagione 1', air_date: '2023-10-19' }],
    }),
  })
  // 8 serie con episodi tracciati, tutte GIÀ COMPLETATE (3/3): riempiono il
  // limite di «Riprendi a guardare» e poi spariscono (nessun prossimo episodio).
  const finite = Array.from({ length: 8 }, (_, i) => 801 + i)
  await mockSupabase(page, {
    user_titles: [
      ...finite.map((id, i) => ({
        id: `f-${id}`, user_id: E2E_USER.id, tmdb_id: id, media_type: 'tv', title: `Finita ${i + 1}`,
        poster_path: '/p.jpg', status: 'watched', is_favorite: false, personal_rating: null,
        created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
      })),
      {
        id: 's-900', user_id: E2E_USER.id, tmdb_id: 900, media_type: 'tv', title: 'Scavengers Reign',
        poster_path: '/p.jpg', status: 'in_progress', is_favorite: false, personal_rating: null,
        created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
      },
    ],
    user_episodes: finite.flatMap((id, i) =>
      [1, 2, 3].map((ep) => ({
        id: `e-${id}-${ep}`, user_id: E2E_USER.id, tv_id: id,
        season_number: 1, episode_number: ep,
        watched_at: `2026-08-0${i + 1}T00:00:00Z`,
      })),
    ),
  })

  await page.goto('/')

  // La serie "In corso" compare comunque, nonostante le 8 serie finite davanti.
  const riprendi = page.locator('section', { hasText: 'Riprendi a guardare' }).first()
  await expect(riprendi.getByText('Scavengers Reign')).toBeVisible()
})

test('a chi non ha ancora niente la Sala dà il benvenuto, non il bentornato', async ({ page }) => {
  await signIn(page)
  await mockAiApi(page)
  await mockTmdb(page)
  await mockSupabase(page, { user_titles: [] })

  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Benvenuto al cinema' })).toBeVisible()
})
