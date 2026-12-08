import { test, expect, type Page } from '@playwright/test'
import { mockTmdb, mockSupabase, signIn } from './support/mocks'
import { idLocale } from '../src/lib/filmLocali'

// La sezione YouTube con le sue cartelle: i video di una cartella (un canale,
// una playlist) stanno insieme come gli episodi di una serie, in ordine, e si
// guardano uno dopo l'altro. Erano 115 righe sciolte in ordine alfabetico.

const FILE: [string, number][] = [
  ['YouTube/Aldo Giovanni e Giacomo/002 - Mai Dire Gol - Gli arbitri e la posizione [bbbbbbbbbbb].mp4', 6_200_000],
  ['YouTube/Aldo Giovanni e Giacomo/001 - Mai Dire Gol - Gli arbitri [aaaaaaaaaaa].mp4', 6_100_000],
  ['YouTube/Aldo Giovanni e Giacomo/010 - Mai Dire Gol - Mr. Flanagan [ccccccccccc].mp4', 6_300_000],
  ['YouTube/Ricetta veloce [ddddddddddd].mp4', 900_000],
]
const id = (percorso: string) => {
  const [nome, peso] = [percorso.split('/').pop() as string, FILE.find(([p]) => p === percorso)?.[1] ?? 0]
  return idLocale({ name: nome, size: peso })
}

async function mockCartella(page: Page) {
  await page.addInitScript((file) => {
    ;(window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker = async () => {
      const ciak = await (await navigator.storage.getDirectory()).getDirectoryHandle('Ciak', { create: true })
      for (const [percorso, dimensione] of file) {
        const parti = percorso.split('/')
        let dir = ciak
        for (const p of parti.slice(0, -1)) dir = await dir.getDirectoryHandle(p, { create: true })
        const scrivi = await (await dir.getFileHandle(parti[parti.length - 1], { create: true })).createWritable()
        await scrivi.truncate(dimensione)
        await scrivi.close()
      }
      return ciak
    }
  }, FILE)
}

test.beforeEach(async ({ page }) => {
  await signIn(page)
  await mockTmdb(page)
  await mockSupabase(page, { user_streaming: [] })
  await page.route('https://api.theintrodb.org/**', (route) => route.abort())
  await page.route('**/api/sigle*', (route) => route.fulfill({ json: { inizio: null, finale: null } }))
  await page.route('**/api/sottotitoli', (route) => route.fulfill({ json: { candidati: [] } }))
  await page.addInitScript(() => localStorage.setItem('ciak:videoteca-forma', JSON.stringify('lista')))
  await mockCartella(page)
})

test('i video di una cartella di YouTube stanno insieme, in ordine, e si guardano uno dopo l’altro', async ({ page }) => {
  await page.goto('/streaming')
  await page.getByRole('button', { name: '📂 Collega la cartella dei film' }).click()
  // Due righe: la cartella e il video sciolto.
  await expect(page.getByRole('list', { name: 'Video della videoteca' }).locator(':scope > li')).toHaveCount(2)
  const cartella = page.getByRole('button', { name: /^Aldo Giovanni e Giacomo ▸/ })
  await expect(cartella).toContainText('YouTube · 3 video')
  await cartella.click()
  // In ordine di numero: 001, 002, 010.
  const video = page.getByRole('list', { name: 'Video di Aldo Giovanni e Giacomo' }).getByRole('listitem')
  await expect(video).toHaveCount(3)
  await expect(video.nth(0)).toContainText('001 - Mai Dire Gol - Gli arbitri')
  await expect(video.nth(1)).toContainText('002 - Mai Dire Gol')
  await expect(video.nth(2)).toContainText('010 - Mai Dire Gol')

  // «Guarda di fila» parte dal primo, e il lettore sa qual è il prossimo.
  await page.getByRole('toolbar', { name: 'Comandi di Aldo Giovanni e Giacomo' }).getByRole('button', { name: '▶ Guarda di fila' }).click()
  await expect(page).toHaveURL(new RegExp(`/streaming/${id(FILE[1][0])}$`))
  await expect(page.getByRole('button', { name: /successivo: 002 - Mai Dire Gol/ })).toBeVisible()
  // Finito, parte il prossimo da solo.
  await page.evaluate(() => document.querySelector('video')?.dispatchEvent(new Event('ended')))
  await expect(page).toHaveURL(new RegExp(`/streaming/${id(FILE[0][0])}$`), { timeout: 15_000 })
})
