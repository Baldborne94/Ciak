import { test, expect } from '@playwright/test'
import { mockTmdb, mockSupabase, signIn, E2E_USER } from './support/mocks'

// Il Profilo di gusto: l'identità cinefila e «I tuoi titoli col voto più
// alto», che non si ferma ai primi dieci. I numeri stanno nelle Statistiche.

function riga(n: number, over: Record<string, unknown> = {}) {
  return {
    id: `row-${n}`, user_id: E2E_USER.id, tmdb_id: n, media_type: 'movie', title: `Titolo ${n}`,
    poster_path: '/p.jpg', status: 'watched', is_favorite: false, personal_rating: 5, notes: null,
    watched_at: '2025-03-01T00:00:00Z', genre_ids: [18], rewatch: false,
    created_at: '2025-01-01T00:00:00Z', updated_at: '2025-01-01T00:00:00Z', ...over,
  }
}

test.beforeEach(async ({ page }) => {
  await signIn(page)
})

test('il profilo non ripete le Statistiche: tiene l’identità e i titoli amati, i numeri stanno là', async ({ page }) => {
  // Visti, votati, voto medio, generi, «Cosa guardi» e «Come voti» c'erano
  // qui e nelle Statistiche, uguali.
  await mockTmdb(page)
  await mockSupabase(page, { user_titles: [riga(550), riga(551)] })

  await page.goto('/profilo')
  await expect(page.getByText('La tua identità cinefila', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: /voto più alto/ })).toBeVisible()
  for (const doppione of [/Cosa guardi/, /Come voti/, /Generi preferiti/]) {
    await expect(page.getByRole('heading', { name: doppione })).toHaveCount(0)
  }
  await page.getByRole('link', { name: '📊 Statistiche' }).last().click()
  await expect(page).toHaveURL(/\/statistiche$/)
})

test('i titoli col voto più alto non si fermano ai primi dieci', async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page, { user_titles: Array.from({ length: 30 }, (_, i) => riga(1000 + i)) })

  await page.goto('/profilo')

  const sezione = page.locator('section', { has: page.getByRole('heading', { name: /voto più alto/ }) })
  await expect(sezione.getByText('30 a cinque stelle su 30 votati.', { exact: false })).toBeVisible()
  await expect(sezione.getByRole('link')).toHaveCount(24)
  await sezione.getByRole('button', { name: 'Mostra altri (6)' }).click()
  await expect(sezione.getByRole('link')).toHaveCount(30)
})
