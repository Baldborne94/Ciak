import { test, expect } from '@playwright/test'
import { E2E_USER, mockSupabase, mockTmdb, signIn } from './support/mocks'
import { chiaveVideotecaArchivio } from '../src/lib/offlineCache'

// La ricerca unica: Ctrl+K da ogni pagina (o il 🔎 nella barra) trova un
// titolo nella videoteca, nell'archivio e nel catalogo, e porta dritto alla
// cosa da fare. Le frecce scelgono, Invio apre.

test.beforeEach(async ({ page }) => {
  await signIn(page)
  // La copia della videoteca dell'ultima lettura: Alien si guarda subito.
  await page.addInitScript(
    ({ chiave, utente }) =>
      localStorage.setItem(
        chiave,
        JSON.stringify({
          salvatoIl: new Date().toISOString(),
          dati: [
            { user_id: utente, drive_file_id: 'loc-alien', nome_file: 'Alien.1979.mp4', tmdb_id: 348, media_type: 'movie', titolo: 'Alien', poster_path: null, stagione: null, episodio: null, abbinato_a_mano: false, posizione: 0, durata: 7000, secondi_visti: 0, visto_il: null },
          ],
        }),
      ),
    { chiave: chiaveVideotecaArchivio(E2E_USER.id), utente: E2E_USER.id },
  )
  await mockSupabase(page, {
    user_titles: [
      { id: 't-679', user_id: E2E_USER.id, tmdb_id: 679, media_type: 'movie', title: 'Aliens - Scontro finale', poster_path: null, status: 'to_watch', is_favorite: false, personal_rating: null, notes: null, watched_at: null, genre_ids: [], rewatch: false, created_at: '2026-01-01', updated_at: '2026-01-01' },
    ],
  })
  await mockTmdb(page, {
    searchMulti: [
      { id: 348, media_type: 'movie', title: 'Alien', original_title: 'Alien', release_date: '1979-05-25', poster_path: null },
      { id: 8077, media_type: 'movie', title: 'Alien³', original_title: 'Alien³', release_date: '1992-05-22', poster_path: null },
    ],
  })
})

test('Ctrl+K trova il titolo nella videoteca, nell’archivio e nel catalogo, e Invio porta dritto al film', async ({ page }) => {
  await page.goto('/statistiche')
  // La pagina pronta (e la barra con lei), poi la scorciatoia.
  await expect(page.getByRole('button', { name: 'Cerca ovunque' })).toBeVisible()
  await page.keyboard.press('Control+k')
  const finestra = page.getByRole('dialog', { name: 'Cerca ovunque' })
  await expect(finestra).toBeVisible()
  await page.keyboard.type('alien')

  await expect(finestra.getByRole('list', { name: 'Nella videoteca' }).getByRole('link')).toHaveAccessibleName('Alien: ▶ Guarda')
  await expect(finestra.getByRole('list', { name: 'Nel tuo archivio' }).getByRole('link')).toHaveAccessibleName('Aliens - Scontro finale: Apri la scheda')
  // Alien è già sopra: nel catalogo resta solo Alien³.
  await expect(finestra.getByRole('list', { name: 'Nel catalogo' }).getByRole('link')).toHaveAccessibleName('Alien³: Apri la scheda')

  await page.keyboard.press('ArrowDown')
  await expect(finestra.getByRole('link', { name: 'Alien: ▶ Guarda' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/streaming\/loc-alien$/)
  await expect(finestra).toBeHidden()
})

test('dal 🔎 della barra, per chi non ha la tastiera; Esc chiude', async ({ page }) => {
  await page.goto('/statistiche')
  await page.getByRole('button', { name: 'Cerca ovunque' }).click()
  const finestra = page.getByRole('dialog', { name: 'Cerca ovunque' })
  await expect(finestra.getByRole('searchbox')).toBeFocused()
  await page.keyboard.type('aliens')
  await finestra.getByRole('link', { name: 'Aliens - Scontro finale: Apri la scheda' }).click()
  await expect(page).toHaveURL(/\/title\/movie\/679$/)

  await page.getByRole('button', { name: 'Cerca ovunque' }).click()
  await expect(finestra).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(finestra).toBeHidden()
})

test('Ctrl+K porta anche alle pagine, e prima di scrivere mostra gli ultimi titoli aperti', async ({ page }) => {
  // Aperta una scheda, Ctrl+K la propone subito: quasi sempre si cerca ciò
  // che si è appena guardato.
  await page.goto('/title/movie/348')
  await expect(page.getByRole('button', { name: 'Cerca ovunque' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('Control+k')
  const finestra = page.getByRole('dialog', { name: 'Cerca ovunque' })
  await expect(finestra.getByRole('list', { name: 'Aperti di recente' }).getByRole('link')).toHaveAccessibleName(/: Apri la scheda$/)

  // Una pagina si trova anche con le parole che si direbbero.
  await page.keyboard.type('doppioni')
  await expect(finestra.getByRole('list', { name: 'Pagine' }).getByRole('link')).toHaveAccessibleName('Salute della videoteca: Vai')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/streaming\/salute$/)
})
