import { test, expect } from '@playwright/test'
import { mockTmdb, mockSupabase, signIn, E2E_USER } from './support/mocks'
import { movieDetail } from './support/fixtures'
import { idLocale } from '../src/lib/filmLocali'

// Il profilo bambini: attivato dalle Impostazioni col PIN, il dispositivo
// mostra solo la videoteca, coi titoli adatti all'età secondo le
// classificazioni di TMDB; le altre pagine riportano lì, e si esce col PIN.

const FILE = {
  song: { percorso: 'FILM/Song.of.the.Sea.2014.mp4', peso: 6_000_000 },
  alien: { percorso: 'FILM/Alien.1979.mp4', peso: 6_001_000 },
  kells: { percorso: 'FILM/The.Secret.of.Kells.2009.mp4', peso: 6_002_000 },
}
const id = (k: keyof typeof FILE) => idLocale({ name: FILE[k].percorso.split('/').pop()!, size: FILE[k].peso })
const voce = (k: keyof typeof FILE, tmdb_id: number, titolo: string) => ({
  id: `s-${k}`, user_id: E2E_USER.id, drive_file_id: id(k), nome_file: FILE[k].percorso.split('/').pop(), tmdb_id, media_type: 'movie', titolo,
  poster_path: `/p${tmdb_id}.jpg`, stagione: null, episodio: null, abbinato_a_mano: false, posizione: 0, durata: 5000, secondi_visti: 0, visto_il: null,
})
// Le classificazioni come le dà TMDB: «T» in Italia, «R» negli Stati Uniti;
// Kells non ne ha nessuna, e per prudenza non si mostra.
const uscite = (paese: string, sigla: string) => ({ release_dates: { results: [{ iso_3166_1: paese, release_dates: [{ certification: sigla }] }] } })
const DETTAGLI: Record<number, Record<string, unknown>> = {
  110416: movieDetail(110416, 'La canzone del mare', { original_title: 'Song of the Sea', ...uscite('IT', 'T') }),
  348: movieDetail(348, 'Alien', uscite('US', 'R')),
  26963: movieDetail(26963, 'The Secret of Kells'),
}

test('il profilo bambini: solo la videoteca, solo i titoli adatti, e si esce col PIN', async ({ page }) => {
  await signIn(page)
  await page.addInitScript(() => localStorage.setItem('ciak:videoteca-forma', JSON.stringify('lista')))
  await mockTmdb(page, { detailOf: (_tipo, n) => DETTAGLI[n] })
  await mockSupabase(page, { user_streaming: [voce('song', 110416, 'La canzone del mare'), voce('alien', 348, 'Alien'), voce('kells', 26963, 'The Secret of Kells')] })
  await page.addInitScript((file) => {
    ;(window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker = async () => {
      const ciak = await (await navigator.storage.getDirectory()).getDirectoryHandle('Ciak', { create: true })
      for (const { percorso, peso } of file) {
        const parti = percorso.split('/')
        let dir = ciak
        for (const p of parti.slice(0, -1)) dir = await dir.getDirectoryHandle(p, { create: true })
        const w = await (await dir.getFileHandle(parti[parti.length - 1], { create: true })).createWritable()
        await w.truncate(peso)
        await w.close()
      }
      return ciak
    }
  }, Object.values(FILE))

  await page.goto('/streaming')
  await page.getByRole('button', { name: '📂 Collega la cartella dei film' }).click()
  await expect(page.getByTitle(/Alien\.1979\.mp4/)).toBeVisible()

  // Attivato dalle Impostazioni, fino a 10 anni.
  await page.goto('/settings')
  const sezione = page.getByRole('region', { name: 'Profilo bambini' })
  await sezione.getByLabel(/Fino a/).selectOption('10')
  await sezione.getByLabel('PIN per uscire').fill('2468')
  await sezione.getByLabel('Di nuovo').fill('2468')
  await sezione.getByRole('button', { name: 'Attiva su questo dispositivo' }).click()

  // Fuori dalla videoteca si torna lì, con la fascia che lo dice e la barra ridotta.
  await expect(page).toHaveURL(/\/streaming$/)
  await expect(page.getByText('👧 Profilo bambini: solo la videoteca, coi titoli fino a 10 anni.')).toBeVisible()
  await expect(page.getByRole('link', { name: '📊 Statistiche' })).toHaveCount(0)
  await expect(page.getByTitle(/Song\.of\.the\.Sea\.2014\.mp4/)).toBeVisible()
  await expect(page.getByTitle(/Alien\.1979\.mp4/)).toHaveCount(0)
  await expect(page.getByTitle(/Secret\.of\.Kells/)).toHaveCount(0)
  await page.goto('/statistiche')
  await expect(page).toHaveURL(/\/streaming$/)
  // Un film non adatto, da un vecchio link: non parte.
  await page.goto(`/streaming/${id('alien')}`)
  await expect(page).toHaveURL(/\/streaming$/)

  // Si esce solo col PIN giusto.
  await page.getByRole('button', { name: 'Esci dal profilo bambini' }).click()
  const uscita = page.getByRole('dialog', { name: 'Esci dal profilo bambini' })
  await uscita.getByLabel('PIN').fill('1111')
  await uscita.getByRole('button', { name: 'Esci' }).click()
  await expect(uscita.getByRole('alert')).toHaveText('PIN sbagliato.')
  await uscita.getByLabel('PIN').fill('2468')
  await uscita.getByRole('button', { name: 'Esci' }).click()
  await expect(page.getByText(/Profilo bambini: solo la videoteca/)).toHaveCount(0)
  await expect(page.getByTitle(/Alien\.1979\.mp4/)).toBeVisible()
})
