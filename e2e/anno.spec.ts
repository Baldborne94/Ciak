import { test, expect } from '@playwright/test'
import { mockTmdb, mockSupabase, signIn, E2E_USER } from './support/mocks'

// Il tuo anno in videoteca: il riepilogo di ciò che si è finito di guardare
// dai propri file, un anno alla volta. Le date seguono l'anno in corso, così
// il test non invecchia.

const ANNO = new Date().getFullYear()
const voce = (id: string, titolo: string, quando: string | null, altro: Record<string, unknown> = {}) => ({
  id: `s-${id}`,
  user_id: E2E_USER.id,
  drive_file_id: `loc-${id}`,
  nome_file: `${id}.mp4`,
  tmdb_id: Number(id.replace(/\D/g, '')) || 1,
  media_type: 'movie',
  titolo,
  poster_path: `/poster-${id}.jpg`,
  stagione: null,
  episodio: null,
  abbinato_a_mano: false,
  posizione: 0,
  durata: 6000,
  secondi_visti: 0,
  visto_il: quando,
  ...altro,
})
const episodio = (n: number, giorno: string) =>
  voce(`shogun${n}`, 'Shōgun', `${giorno}T20:00:00`, { tmdb_id: 126308, media_type: 'tv', stagione: 1, episodio: n, durata: 3600, poster_path: '/shogun.jpg' })

test('il riepilogo dell’anno: ore, la serie, la maratona; e gli anni prima', async ({ page }) => {
  await signIn(page)
  await mockTmdb(page)
  await mockSupabase(page, {
    user_streaming: [
      voce('alien348', 'Alien', `${ANNO}-01-10T21:00:00`),
      episodio(1, `${ANNO}-01-20`),
      episodio(2, `${ANNO}-01-20`),
      episodio(3, `${ANNO}-01-20`),
      voce('aliens679', 'Aliens', `${ANNO - 1}-06-01T21:00:00`),
      voce('kells', 'Kells', null),
    ],
  })

  // (Dalla videoteca ci si arriva dal menu «⋯ Altro», con la cartella o il
  // server collegati: vedi streaming.spec.ts.)
  await page.goto('/streaming/anno')

  await expect(page.getByRole('heading', { name: `Il tuo ${ANNO} in videoteca` })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Davanti allo schermo' })).toContainText('5 ore')
  await expect(page.getByRole('region', { name: 'Davanti allo schermo' })).toContainText('1 film e 3 episodi finiti')
  await expect(page.getByRole('region', { name: 'La serie dell’anno' })).toContainText('Shōgun')
  await expect(page.getByRole('region', { name: 'La maratona più lunga' })).toContainText('20 gennaio')
  await expect(page.getByRole('region', { name: 'La maratona più lunga' })).toContainText('3 di fila, 3 h 00 min')
  await expect(page.getByRole('region', { name: 'Ciò che hai guardato' }).getByRole('img')).toHaveCount(2)

  // L'anno prima, col suo riepilogo.
  await page.getByRole('group', { name: 'Anno' }).getByRole('button', { name: String(ANNO - 1) }).click()
  await expect(page.getByRole('heading', { name: `Il tuo ${ANNO - 1} in videoteca` })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Il primo dell’anno' })).toContainText('Aliens')
  await expect(page.getByRole('region', { name: 'La serie dell’anno' })).toHaveCount(0)
})

test('senza niente di finito, lo si dice', async ({ page }) => {
  await signIn(page)
  await mockTmdb(page)
  await mockSupabase(page, { user_streaming: [] })
  await page.goto('/streaming/anno')
  await expect(page.getByText('Ancora niente da raccontare')).toBeVisible()
})

test('il tuo anno di tutto l’archivio: dal diario e dagli episodi, coi registi dalla cache delle Statistiche', async ({ page }) => {
  await signIn(page)
  await mockTmdb(page)
  // I fatti dei titoli come li lasciano le Statistiche.
  await page.addInitScript(() =>
    localStorage.setItem(
      'ciak:title-facts:v1',
      JSON.stringify({
        'movie-348': { genres: ['Fantascienza'], directors: ['Ridley Scott'], cast: ['Sigourney Weaver'], runtime: 117, year: 1979, episodes: null },
        'movie-78': { genres: ['Fantascienza'], directors: ['Ridley Scott'], cast: ['Harrison Ford'], runtime: 117, year: 1982, episodes: null },
        'tv-126308': { genres: ['Dramma'], directors: [], cast: [], runtime: 60, year: 2024, episodes: 10 },
      }),
    ),
  )
  const visione = (id: string, tmdb_id: number, title: string, watched_on: string, rating: number | null, media_type = 'movie') => ({
    id, user_id: E2E_USER.id, tmdb_id, media_type, title, poster_path: `/p${tmdb_id}.jpg`, watched_on, rating, note: null, created_at: `${watched_on}T20:00:00Z`,
  })
  await mockSupabase(page, {
    user_diary: [
      visione('d1', 348, 'Alien', `${ANNO}-01-10`, 5),
      visione('d2', 78, 'Blade Runner', `${ANNO}-02-14`, 4),
      visione('d3', 348, 'Alien', `${ANNO}-02-20`, 5),
      visione('d4', 1091, 'La cosa', `${ANNO - 1}-10-31`, 3),
    ],
    user_episodes: [1, 2, 3].map((n) => ({ id: `e${n}`, user_id: E2E_USER.id, tv_id: 126308, season_number: 1, episode_number: n, watched_at: `${ANNO}-03-0${n}T21:00:00Z` })),
  })

  // Dal Diario, accanto al titolo.
  await page.goto('/diario')
  await page.getByRole('link', { name: '📅 Il tuo anno' }).click()
  await expect(page).toHaveURL(/\/anno$/)
  await expect(page.getByRole('heading', { name: `Il tuo ${ANNO}` })).toBeVisible()
  // 2×117 + 117 minuti di film, 3 episodi da un'ora.
  const schermo = page.getByRole('region', { name: 'Davanti allo schermo' })
  await expect(schermo).toContainText('9 ore')
  await expect(schermo).toContainText('2 film, 1 serie e 3 episodi · 1 titolo rivisto')
  await expect(page.getByRole('region', { name: 'Il regista dell’anno' })).toContainText('Ridley Scott')
  await expect(page.getByRole('region', { name: 'Il voto medio' })).toContainText('★ 4,7')
  await expect(page.getByRole('region', { name: 'I più amati' }).getByRole('img')).toHaveCount(1)

  await page.getByRole('group', { name: 'Anno' }).getByRole('button', { name: String(ANNO - 1) }).click()
  await expect(page.getByRole('region', { name: 'Il primo dell’anno' })).toContainText('La cosa')
})

test('il tuo anno senza niente nel diario lo dice', async ({ page }) => {
  await signIn(page)
  await mockTmdb(page)
  await mockSupabase(page, { user_diary: [], user_episodes: [] })
  await page.goto('/anno')
  await expect(page.getByText('Ancora niente da raccontare')).toBeVisible()
})
