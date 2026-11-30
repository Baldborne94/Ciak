import { test, expect, type Page, type Request } from '@playwright/test'
import { mockTmdb, mockSupabase, signIn } from './support/mocks'

// Si entra solo con email e password: l'accesso con Google non c'è più. Chi
// entrava con Google la password la sceglie dalle Impostazioni, sullo stesso
// account; chi l'ha dimenticata se ne fa mandare una nuova per email.

const recuperoDa = (page: Page) =>
  page.waitForRequest((r: Request) => r.url().includes('/auth/v1/recover') && r.method() === 'POST')
const nuovaPasswordDa = (page: Page) =>
  page.waitForRequest((r: Request) => r.url().endsWith('/auth/v1/user') && r.method() === 'PUT')

async function scegliPassword(page: Page, password: string) {
  await page.getByLabel('Nuova password').fill(password)
  await page.getByLabel('Ripetila').fill(password)
  await page.getByRole('button', { name: 'Salva la password' }).click()
}

test.beforeEach(async ({ page }) => {
  await mockTmdb(page)
  await mockSupabase(page)
})

test('la pagina di accesso non offre più Google, e la password dimenticata arriva per email', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('button', { name: /Accedi/ }).first()).toBeVisible()
  await expect(page.getByText(/Google/)).toHaveCount(0)

  // Senza email non c'è a chi mandarla: lo si dice.
  await page.getByRole('button', { name: 'Password dimenticata?' }).click()
  await expect(page.getByText('Scrivi la tua email qui sopra')).toBeVisible()

  await page.getByPlaceholder('tu@esempio.com').fill('spettatore@ciak.test')
  const richiesta = recuperoDa(page)
  await page.getByRole('button', { name: 'Password dimenticata?' }).click()
  expect((await richiesta).postDataJSON()).toMatchObject({ email: 'spettatore@ciak.test' })
  await expect(page.getByText(/Ti ho mandato un'email a spettatore@ciak\.test/)).toBeVisible()
})

test('dalle Impostazioni chi entrava con Google sceglie la password, sullo stesso account', async ({ page }) => {
  await signIn(page)
  await page.goto('/settings')
  const accesso = page.locator('section').filter({ has: page.getByRole('heading', { name: '🔑 Accesso' }) })
  await expect(accesso).toContainText('spettatore@ciak.test')

  const richiesta = nuovaPasswordDa(page)
  await scegliPassword(page, 'popcorn-1979')
  expect((await richiesta).postDataJSON()).toMatchObject({ password: 'popcorn-1979' })
  await expect(accesso.getByRole('status')).toContainText('Password salvata')
})

test('dal link dell’email si entra e si sceglie subito la password nuova', async ({ page }) => {
  // Così torna Supabase dal link di «Password dimenticata?» (flusso implicito).
  await page.goto('/#access_token=e2e-recupero&expires_in=3600&refresh_token=e2e-r&token_type=bearer&type=recovery')
  const finestra = page.getByRole('dialog', { name: 'Scegli la password nuova' })
  await expect(finestra).toBeVisible()

  const richiesta = nuovaPasswordDa(page)
  await scegliPassword(page, 'popcorn-1979')
  expect((await richiesta).postDataJSON()).toMatchObject({ password: 'popcorn-1979' })
  await expect(finestra).toHaveCount(0)
  await expect(page.getByText(/Password salvata/)).toBeVisible()
})

test('con lo spazio del browser pieno di copie, l’accesso si salva lo stesso e resta dopo aver ricaricato', async ({ page }) => {
  // Le copie di Ciak (l'archivio offline, i dati dei titoli…) avevano riempito
  // i 5 MB del sito: la sessione restava in memoria e ricaricando si era fuori.
  await page.addInitScript(() => {
    if (sessionStorage.getItem('riempito')) return
    sessionStorage.setItem('riempito', '1')
    let n = 0
    for (const pezzo of [1_000_000, 100_000, 10_000, 1_000, 100]) {
      const testo = 'x'.repeat(pezzo)
      for (;;) {
        try {
          localStorage.setItem(`ciak:offline:copia-${n++}`, testo)
        } catch {
          break
        }
      }
    }
  })
  // Il login risponde con una sessione vera, lontana dalla scadenza.
  await page.route('https://e2e-fake.supabase.co/auth/v1/token**', (route) =>
    route.fulfill({
      json: {
        access_token: 'e2e-access-token',
        refresh_token: 'e2e-refresh-token',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: 'e2e-user', aud: 'authenticated', role: 'authenticated', email: 'spettatore@ciak.test', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
      },
    }),
  )
  await page.goto('/login')
  await page.getByPlaceholder('tu@esempio.com').fill('spettatore@ciak.test')
  await page.getByPlaceholder('••••••••').fill('popcorn-1979')
  await page.getByRole('button', { name: '🎟️ Accedi' }).click()
  await expect(page.getByRole('button', { name: 'Esci' })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('button', { name: 'Esci' })).toBeVisible()
  // Per farle posto se n'è andata una copia, non l'accesso.
  expect(await page.evaluate(() => localStorage.getItem('sb-e2e-fake-auth-token'))).toContain('e2e-access-token')
})

// Il server che non risponde, come col tablet fuori casa e Tailscale spento:
// al posto di «Failed to fetch» si dice cosa fare.
for (const caso of [
  { nome: 'sul NAS consiglia Tailscale', suNas: true, testo: /Il server di casa non risponde\. Fuori casa serve Tailscale acceso su questo dispositivo/ },
  { nome: 'altrove consiglia la connessione', suNas: false, testo: 'Ciak non riesce a raggiungere il server: controlla la connessione e riprova.' },
]) {
  test(`login col server che non risponde: ${caso.nome}`, async ({ page }) => {
    // Sul NAS la configurazione la scrive il server nella pagina.
    if (caso.suNas) await page.addInitScript(() => ((window as unknown as { __CIAK__: object }).__CIAK__ = {}))
    await page.route('**/auth/v1/token**', (route) => route.abort('internetdisconnected'))
    await page.goto('/login')
    await page.getByPlaceholder('tu@esempio.com').fill('spettatore@ciak.test')
    await page.getByPlaceholder('••••••••').fill('popcorn-1979')
    await page.getByRole('button', { name: '🎟️ Accedi' }).click()
    await expect(page.getByText(caso.testo)).toBeVisible()
    await expect(page.getByText(/Failed to fetch/)).toHaveCount(0)
  })
}
