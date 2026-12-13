import { test, expect, type Locator, type Page } from '@playwright/test'
import { mockTmdb, mockSupabase, mockAiApi, signIn, E2E_USER } from './support/mocks'
import { browsePage, movie, movieDetail, collectionDetail } from './support/fixtures'

// Sul telefono il mouse non c'è: un comando che compare solo passandoci sopra
// non si vede, e quindi non si usa. Le ✕ di «Continua la saga» erano così,
// insieme al «+» delle locandine e alle ✕ di diario e liste. Qui si guarda la
// pagina come la vede un dito: emulazione mobile, tocco, niente hover.

const TELEFONO = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }

const opacita = (l: Locator) =>
  l.evaluate((el) => {
    let o = 1
    for (let e: Element | null = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity)
    return o
  })

function riga(tmdbId: number, title: string, status: string, over: Record<string, unknown> = {}) {
  return {
    id: `r-${tmdbId}`, user_id: E2E_USER.id, tmdb_id: tmdbId, media_type: 'movie', title, poster_path: '/p.jpg', status,
    is_favorite: false, personal_rating: 4, watched_at: '2026-08-01T00:00:00Z', genre_ids: [27],
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-08-01T00:00:00Z', ...over,
  }
}

async function conSaga(page: Page) {
  await signIn(page)
  await mockAiApi(page)
  await mockTmdb(page, {
    detail: movieDetail(700, 'Hellraiser', { belongs_to_collection: { id: 900 } }),
    collection: collectionDetail(900, {
      name: 'Hellraiser Collection',
      parts: [movie(700, 'Hellraiser', { release_date: '1987-09-11' }), movie(701, 'Hellbound: Hellraiser II', { release_date: '1988-12-23' })],
    }),
  })
  await mockSupabase(page, { user_titles: [riga(700, 'Hellraiser', 'watched')] })
  await page.goto('/')
  return page.locator('section', { hasText: 'Continua la saga' }).first()
}

test.describe('sul telefono', () => {
  test.use(TELEFONO)

  test('la ✕ di «Continua la saga» si vede e, toccata, toglie la saga', async ({ page }) => {
    const saga = await conSaga(page)
    await expect(saga.getByText('Hellbound: Hellraiser II')).toBeVisible()
    await expect(saga.getByText(/tocca ✕ sulla locandina/)).toBeVisible()
    const x = saga.getByRole('button', { name: 'Non mi interessa continuare questa saga' })
    // A poll: la pagina appena aperta affiora in 180 ms (il passaggio di Layout),
    // e in quell'istante anche la ✕ è un po' trasparente. Quello che conta è che
    // finito il passaggio si veda del tutto, non che sia opaca al primo istante.
    await expect.poll(() => opacita(x)).toBe(1)
    // Abbastanza grande da prenderla col dito.
    const box = (await x.boundingBox())!
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(36)
    await x.tap()
    await expect(page.getByText('Hellbound: Hellraiser II')).toHaveCount(0)
  })

  test('il «+» delle azioni rapide si vede su ogni locandina', async ({ page }) => {
    await signIn(page)
    await mockTmdb(page, { discover: () => browsePage('Scoperta', 1) })
    await mockSupabase(page, { user_titles: [] })
    await page.goto('/genre/movie/27')
    const piu = page.getByRole('button', { name: 'Azioni rapide' }).first()
    await expect(piu).toBeVisible()
    // A poll per il passaggio fra le pagine, come sopra.
    await expect.poll(() => opacita(piu)).toBe(1)
  })

  test('nel diario le stelle si possono toccare una mezza alla volta, e la ✕ si vede', async ({ page }) => {
    await signIn(page)
    await mockTmdb(page)
    const db = await mockSupabase(page, {
      user_titles: [riga(550, 'Fight Club', 'watched')],
      user_diary: [{ id: 'd-1', user_id: E2E_USER.id, tmdb_id: 550, media_type: 'movie', title: 'Fight Club', poster_path: '/p.jpg', watched_on: '2026-08-01', rating: 4, note: null, created_at: '2026-08-01T10:00:00Z' }],
    })
    await page.goto('/diario')
    const mezza = page.getByRole('button', { name: '3.5 stelle' }).first()
    await expect(mezza).toBeVisible()
    // Prima erano 8×16 pixel: col dito si prendeva la stella accanto.
    const box = (await mezza.boundingBox())!
    expect(box.width).toBeGreaterThanOrEqual(13)
    expect(box.height).toBeGreaterThanOrEqual(26)
    const x = page.getByRole('button', { name: 'Rimuovi dal diario' }).first()
    await expect(x).toBeVisible()
    await expect.poll(() => opacita(x)).toBe(1)
    await mezza.tap()
    await expect.poll(() => db.tables.user_diary[0]?.rating).toBe(3.5)
  })

  test('nei preferiti le cinque stelle stanno dentro la card', async ({ page }) => {
    await signIn(page)
    await mockTmdb(page)
    const db = await mockSupabase(page, { user_titles: [riga(550, 'Fight Club', 'watched', { is_favorite: true, personal_rating: 5 })] })
    await page.goto('/favorites')
    // Ingrandite per il dito, a 28 px la quinta usciva dal bordo della card.
    const quinta = (await page.getByRole('button', { name: '5 stelle', exact: true }).boundingBox())!
    const note = (await page.getByPlaceholder('Note personali…').boundingBox())!
    expect(quinta.x + quinta.width).toBeLessThanOrEqual(note.x + note.width + 1)
    // Ancora abbastanza grandi da prendere una mezza stella col dito.
    const mezza = page.getByRole('button', { name: '4.5 stelle' })
    expect((await mezza.boundingBox())!.width).toBeGreaterThanOrEqual(12)
    await mezza.tap()
    await expect.poll(() => db.tables.user_titles[0]?.personal_rating).toBe(4.5)
  })
})

test.describe('col mouse', () => {
  test('la ✕ resta nascosta finché non si passa sopra la locandina', async ({ page }) => {
    const saga = await conSaga(page)
    const x = saga.getByRole('button', { name: 'Non mi interessa continuare questa saga' })
    await expect(saga.getByText('Hellbound: Hellraiser II')).toBeVisible()
    expect(await opacita(x)).toBe(0)
    await saga.getByText('Hellbound: Hellraiser II').hover()
    await expect.poll(() => opacita(x)).toBe(1)
  })
})

test.describe('la barra in basso', () => {
  test.use(TELEFONO)

  test('porta alle pagine di tutti i giorni, dice dove si è, e «Altro» apre il menu con «Esci»', async ({ page }) => {
    await signIn(page)
    await mockTmdb(page)
    await mockSupabase(page)
    await page.goto('/')
    const barra = page.getByRole('navigation', { name: 'Barra di navigazione' })
    await expect(barra).toBeVisible()
    await expect(barra.getByRole('link', { name: /Sala/ })).toHaveAttribute('aria-current', 'page')
    // Sul telefono in alto non c'è più «Esci», e il menu si apre da sotto.
    await expect(page.getByRole('button', { name: 'Esci' })).toBeHidden()

    await barra.getByRole('link', { name: /Videoteca/ }).tap()
    await expect(page).toHaveURL(/\/streaming$/)
    await expect(barra.getByRole('link', { name: /Videoteca/ })).toHaveAttribute('aria-current', 'page')
    await barra.getByRole('link', { name: /Liste/ }).tap()
    await expect(page).toHaveURL(/\/lists\/watchlist$/)

    await barra.getByRole('button', { name: /Altro/ }).tap()
    const menu = page.getByRole('navigation', { name: 'Menu principale' })
    await expect(menu.getByRole('link', { name: '📊 Statistiche' })).toBeVisible()
    await expect(menu.getByRole('button', { name: 'Esci' })).toBeVisible()
    // Grande abbastanza da prenderla col pollice.
    const box = (await barra.getByRole('link', { name: /Cerca/ }).boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(44)
  })

  test('non copre il fondo della pagina: l’ultima riga resta sopra la barra', async ({ page }) => {
    await signIn(page)
    await mockTmdb(page)
    await mockSupabase(page)
    await page.goto('/')
    const barra = (await page.getByRole('navigation', { name: 'Barra di navigazione' }).boundingBox())!
    // Fino in fondo, anche se la pagina cresce mentre arrivano i dati.
    await expect
      .poll(async () => {
        await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
        const piede = (await page.locator('footer').locator('div').first().boundingBox())!
        return piede.y + piede.height <= barra.y
      })
      .toBe(true)
  })

  test('sul computer non c’è', async ({ page, browser }) => {
    const grande = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await signIn(grande)
    await mockTmdb(grande)
    await mockSupabase(grande)
    await grande.goto('/')
    await expect(grande.getByRole('navigation', { name: 'Barra di navigazione' })).toBeHidden()
    await grande.close()
    void page
  })
})

test.describe('il ritorno indietro', () => {
  test.use(TELEFONO)

  test('dalla scheda di un titolo «← Indietro» torna alla ricerca; arrivati da fuori, alla Sala', async ({ page }) => {
    await signIn(page)
    await mockTmdb(page, { searchMulti: [movie(550, 'Fight Club')] })
    await mockSupabase(page)
    await page.goto('/search')
    await page.getByPlaceholder(/Cerca un film/).fill('fight')
    await page.getByRole('link', { name: /Fight Club/ }).first().tap()
    await expect(page).toHaveURL(/\/title\/movie\/550$/)
    await page.getByRole('button', { name: 'Torna alla pagina di prima' }).tap()
    await expect(page).toHaveURL(/\/search/)
    // Nelle pagine della barra in basso non serve.
    await expect(page.getByRole('button', { name: 'Torna alla pagina di prima' })).toHaveCount(0)

    // Un link aperto da fuori: indietro uscirebbe da Ciak, si va alla Sala.
    await page.goto('/title/movie/550')
    await page.getByRole('button', { name: 'Torna alla pagina di prima' }).tap()
    await expect(page).toHaveURL(/\/$/)
  })
})

test.describe('la videoteca sul telefono', () => {
  test.use(TELEFONO)

  test('le locandine prima dei comandi: fuori solo la ricerca, il resto in «Filtri»', async ({ page }) => {
    await signIn(page)
    await mockTmdb(page)
    await mockSupabase(page)
    await page.addInitScript(() => {
      ;(window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker = async () => {
        const ciak = await (await navigator.storage.getDirectory()).getDirectoryHandle('Ciak', { create: true })
        const dir = await ciak.getDirectoryHandle('FILM', { create: true })
        const w = await (await dir.getFileHandle('Alien.1979.mp4', { create: true })).createWritable()
        await w.truncate(6_000_000)
        await w.close()
        return ciak
      }
    })
    await page.goto('/streaming')
    await page.getByRole('button', { name: '📂 Collega la cartella dei film' }).tap()
    await expect(page.getByRole('searchbox', { name: 'Cerca nella videoteca' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Ordina la videoteca' })).toBeHidden()
    await page.getByRole('button', { name: 'Filtri' }).tap()
    await expect(page.getByRole('combobox', { name: 'Ordina la videoteca' })).toBeVisible()
    await page.getByRole('combobox', { name: 'Ordina la videoteca' }).selectOption('aggiunti')
    await expect(page.getByRole('button', { name: 'Filtri (1)' })).toBeVisible()
  })
})
