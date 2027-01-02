import { test, expect } from '@playwright/test'
import { mockSupabase, mockTmdb, signIn } from './support/mocks'

test.beforeEach(async ({ page }) => {
  await signIn(page)
  await mockSupabase(page)
  await mockTmdb(page)
})

test('lo scaffale campione permette di cambiare supporto senza sostituire la corsia', async ({ page }) => {
  test.setTimeout(90000)
  await page.goto('/streaming/corsia')
  await page.getByRole('button', { name: 'Scaffale campione' }).click()
  const elenco = page.getByRole('combobox', { name: 'Scegli un titolo' })
  await elenco.selectOption('2', { timeout: 30000 })
  await expect(page.getByRole('button', { name: 'Inserisci Blu-ray' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Formato' }).selectOption('DVD')
  await page.getByRole('button', { name: 'Inserisci DVD' }).click()
  await page.getByRole('button', { name: 'Torna alla corsia', exact: true }).click()
  await elenco.selectOption('0')
  await expect(page.getByRole('button', { name: 'Inserisci VHS' })).toBeVisible()
  await page.getByRole('button', { name: 'Rimetti sullo scaffale' }).click()
  await page.getByRole('button', { name: 'Torna alla corsia 1997' }).click()
  await expect(page.getByRole('button', { name: 'Avanti' })).toBeVisible({ timeout: 30000 })
})

test('la corsia dimostrativa mantiene accessibile la Cineteca classica', async ({ page }) => {
  // In CI WebGL usa la CPU anche per ridisegnare la corsia in formato telefono.
  test.setTimeout(90000)
  await page.goto('/streaming/corsia')
  await expect(page.getByRole('heading', { name: /CIAK VIDEO/ })).toBeVisible({ timeout: 25000 })
  await expect(
    page.getByRole('button', { name: 'Avanti' }).or(page.getByRole('button', { name: 'Riprova' })),
  ).toBeVisible({ timeout: 15000 })
  if (await page.getByRole('button', { name: 'Avanti' }).isVisible()) {
    await page.setViewportSize({ width: 1280, height: 720 })
    const canvas = page.locator('canvas').first()
    await canvas.click({ position: { x: 120, y: 345 } })
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('button', { name: 'Rimetti sullo scaffale' }).click()
    await canvas.click({ position: { x: 120, y: 345 } })
    await page.getByRole('slider', { name: 'Ruota la custodia' }).press('ArrowRight')
    await page.getByRole('combobox', { name: 'Formato' }).selectOption('VHS')
    await page.getByRole('button', { name: 'Inserisci VHS' }).click()
    await expect(page.getByText(/Proiezione demo/)).toBeVisible()
    await page.getByRole('button', { name: 'Torna alla corsia' }).click()
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByRole('button', { name: 'Avanti' })).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Torna all’ingresso' })).toBeInViewport()
  }
  await page.getByRole('link', { name: /Cineteca classica/ }).click()
  await expect(page).toHaveURL(/streaming\/cineteca$/)
})

test('senza WebGL si può riprovare o uscire', async ({ page }) => {
  await page.addInitScript(() => {
    const originale = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (tipo: string, ...args: unknown[]) {
        return tipo === 'webgl2' ? null : Reflect.apply(originale, this, [tipo, ...args])
      },
    })
  })
  await page.goto('/streaming/corsia')
  await expect(page.getByText(/Corsia non disponibile/)).toBeVisible()
  await page.getByRole('button', { name: 'Riprova' }).click()
  await expect(page.getByRole('link', { name: /Cineteca classica/ })).toBeVisible()
})

test('la perdita WebGL durante la VHS interrompe la proiezione e rende subito disponibile Riprova', async ({
  page,
}) => {
  test.setTimeout(90000)
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/streaming/corsia')
  await page.getByRole('button', { name: 'Avanti' }).waitFor({ timeout: 25000 })
  const canvas = page.locator('canvas').first()
  await canvas.click({ position: { x: 120, y: 345 } })
  await page.getByRole('combobox', { name: 'Formato' }).selectOption('VHS')
  await page.getByRole('button', { name: 'Inserisci VHS' }).click()
  await canvas.evaluate((el) => el.dispatchEvent(new Event('webglcontextlost', { cancelable: true })))
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Riprova' }).click()
  await page.getByRole('button', { name: 'Avanti' }).waitFor({ timeout: 25000 })
  await canvas.click({ position: { x: 120, y: 345 } })
  await expect(page.getByRole('combobox', { name: 'Formato' })).toBeVisible()
})

test('in prima persona il mouse punta, E prende e il cursore torna libero', async ({ page }) => {
  test.setTimeout(150000)
  // Limitiamo i pixel da calcolare con WebGL su CPU.
  await page.setViewportSize({ width: 560, height: 350 })
  await page.clock.install()
  await page.goto('/streaming/corsia')
  const entra = page.getByRole('button', { name: 'Prima persona' })
  await entra.click({ timeout: 55000 })
  await expect(page.getByText(/Mouse per guardare/)).toBeVisible()
  // Dopo la cattura ripartiamo dall’ingresso e avanziamo di un passo di 50 ms.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 10000))
  await page.keyboard.press('Home')
  await page.keyboard.down('w')
  await page.clock.fastForward(50)
  await page.keyboard.up('w')
  // Con puntatore bloccato conta lo spostamento relativo, non la posizione iniziale del mouse.
  await page.evaluate(() => {
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: -599, movementY: -65 }))
  })
  await page.keyboard.press('e')
  await expect(page.getByRole('dialog', { name: 'Ombra' })).toBeVisible({ timeout: 30000 })
  await page.clock.resume()
  expect(await page.evaluate(() => document.pointerLockElement === null)).toBe(true)
  await page.getByRole('button', { name: 'Rimetti sullo scaffale' }).click()
  await expect(entra).toBeVisible()
})

test('dal banco si inserisce il disco a mano e si sceglie il posto', async ({ page }) => {
  test.setTimeout(120000)
  await page.setViewportSize({ width: 720, height: 480 })
  await page.goto('/streaming/corsia')
  await page.getByRole('checkbox', { name: 'Ambiente' }).check()
  await page.getByRole('button', { name: 'Scaffale campione' }).click()
  await page.getByRole('combobox', { name: 'Scegli un titolo' }).selectOption('2', { timeout: 35000 })
  await page.getByRole('button', { name: 'Porta al banco' }).click()
  const sala = page.getByRole('button', { name: 'Entra in sala' })
  await expect(sala).toBeDisabled({ timeout: 40000 })
  await page.getByRole('slider', { name: 'Inserimento manuale' }).press('End')
  await page.getByRole('combobox', { name: 'Posto in sala' }).selectOption('-1')
  await sala.click()
  await expect(sala).toHaveCount(0)
  await page.getByRole('button', { name: 'Torna alla corsia', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Scegli un titolo' })).toBeVisible()
})

test('negozio 1997 cambia reparto e qualità e lascia accessibile la corsia originale', async ({ page }) => {
  test.setTimeout(120000)
  await page.setViewportSize({ width: 800, height: 540 })
  await page.goto('/streaming/corsia')
  await page.getByRole('link', { name: /Negozio 1997/ }).click()
  const reparto = page.getByRole('combobox', { name: 'Vai al reparto' })
  await reparto.selectOption('2', { timeout: 35000 })
  await page.getByLabel('Qualità grafica').selectOption('Prestazioni')
  await reparto.selectOption('4', { timeout: 35000 })
  await page.getByRole('button', { name: 'Torna all’ingresso' }).click()
  await page.getByRole('link', { name: 'Corsia originale' }).click()
  await expect(page).toHaveURL(/\/streaming\/corsia$/)
  await expect(page.getByRole('button', { name: 'Scaffale campione' })).toBeVisible()
})
