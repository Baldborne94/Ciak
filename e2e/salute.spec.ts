import { test, expect, type Page } from '@playwright/test'
import { mockTmdb, mockSupabase, signIn, E2E_USER, type SupabaseMock } from './support/mocks'
import { movie, movieDetail } from './support/fixtures'
import { idLocale } from '../src/lib/filmLocali'

// La salute della videoteca: Ciak trova da sé cosa non va nei file e dice
// cosa fare. Ermetico come negozio.spec.ts: la cartella è una cartella vera
// del browser (OPFS), TMDB e Supabase sono finti. Un video sano comincia con
// l'intestazione di un MP4; quello rotto, come quelli trovati sul NAS dopo un
// download interrotto, con soli zeri.

const SANO = '\u0000\u0000\u0000\u0018ftypmp42'
const FILE: Record<string, { percorso: string; contenuto: string; peso: number }> = {
  alien: { percorso: 'FILM/Alien (1979)/Alien.1979.mp4', contenuto: SANO, peso: 6_000_001 },
  alienSub: { percorso: 'FILM/Alien (1979)/Alien.1979.it.srt', contenuto: '1\n00:00:01,000 --> 00:00:02,000\nCiao\n', peso: 0 },
  aliens: { percorso: 'FILM/Aliens.1986.mp4', contenuto: SANO, peso: 9_000_000 },
  aliensCopia: { percorso: 'FILM/Aliens.1986.copia.mp4', contenuto: SANO, peso: 7_000_000 },
  rotto: { percorso: 'FILM/Rotto.2020.mp4', contenuto: '', peso: 6_000_003 },
  boh: { percorso: 'FILM/Boh.mp4', contenuto: SANO, peso: 6_000_004 },
  kells: { percorso: 'FILM/The.Secret.of.Kells.2009.mkv', contenuto: '\u001aEß£', peso: 6_000_005 },
  shogun1: { percorso: 'SERIE TV/Shogun/Shogun.S01E01.mp4', contenuto: SANO, peso: 6_000_006 },
  shogun1Sub: { percorso: 'SERIE TV/Shogun/Shogun.S01E01.it.srt', contenuto: 'x', peso: 0 },
  shogun2: { percorso: 'SERIE TV/Shogun/Shogun.S01E02.mp4', contenuto: SANO, peso: 6_000_007 },
  shogun2Sub: { percorso: 'SERIE TV/Shogun/Shogun.S01E02.it.srt', contenuto: 'x', peso: 0 },
}
type Chiave = keyof typeof FILE
const nome = (k: Chiave) => FILE[k].percorso.split('/').pop() as string
const id = (k: Chiave) => idLocale({ name: nome(k), size: FILE[k].peso })

async function mockCartella(page: Page) {
  await page.addInitScript((file) => {
    ;(window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker = async () => {
      const ciak = await (await navigator.storage.getDirectory()).getDirectoryHandle('Ciak', { create: true })
      for (const { percorso, contenuto, peso } of file) {
        const parti = percorso.split('/')
        let dir = ciak
        for (const p of parti.slice(0, -1)) dir = await dir.getDirectoryHandle(p, { create: true })
        const scrivi = await (await dir.getFileHandle(parti[parti.length - 1], { create: true })).createWritable()
        await scrivi.write(contenuto)
        if (peso) await scrivi.truncate(peso)
        await scrivi.close()
      }
      return ciak
    }
  }, Object.values(FILE))
}

function voce(k: Chiave, tmdb_id: number, titolo: string, altro: Record<string, unknown> = {}) {
  return {
    id: `s-${k}`,
    user_id: E2E_USER.id,
    drive_file_id: id(k),
    nome_file: nome(k),
    tmdb_id,
    media_type: 'movie',
    titolo,
    poster_path: null,
    stagione: null,
    episodio: null,
    abbinato_a_mano: true,
    posizione: 0,
    durata: 7000,
    secondi_visti: 0,
    visto_il: null,
    ...altro,
  }
}

const serie = { media_type: 'tv', stagione: 1 }

// Righe di file che non ci sono più: il Drive di una volta, un file della
// cartella spostato, e due da tenere (un visto, e un file del server di casa,
// che qui non è collegato: dei suoi file non si sa niente).
function sparita(drive_file_id: string, nome_file: string, altro: Record<string, unknown> = {}) {
  return { ...voce('boh', 1, 'Vecchio'), id: `s-${drive_file_id}`, drive_file_id, nome_file, abbinato_a_mano: false, ...altro }
}
const SPARITE = [
  sparita('1AbCdriveVecchio', 'Vecchio.Drive.2019.mp4', { titolo: 'Vecchio dal Drive' }),
  sparita('loc-spostato', 'Spostato.2021.mp4', { titolo: 'Spostato' }),
  sparita('loc-visto', 'Visto.2020.mp4', { visto_il: '2025-03-01T20:00:00Z' }),
  sparita('jf-casa', 'Da.Casa.2022.mkv'),
]

let db: SupabaseMock

test.beforeEach(async ({ page }) => {
  await signIn(page)
  await mockTmdb(page, {
    detailOf: (tipo, n) =>
      tipo === 'tv' && n === 126308
        ? { ...movieDetail(n, 'Shōgun'), name: 'Shōgun', seasons: [{ id: 1, season_number: 1, episode_count: 10, name: 'Stagione 1' }], last_episode_to_air: { season_number: 1, episode_number: 3 } }
        : tipo === 'movie' && (n === 348 || n === 679)
          ? movieDetail(n, n === 348 ? 'Alien' : 'Aliens')
          : undefined,
  })
  db = await mockSupabase(page, {
    user_streaming: [
      ...SPARITE,
      // Finito a gennaio 2025: da tempo, e non è fra i preferiti.
      voce('alien', 348, 'Alien', { visto_il: '2025-01-10T21:00:00Z' }),
      voce('aliens', 679, 'Aliens'),
      voce('aliensCopia', 679, 'Aliens'),
      voce('shogun1', 126308, 'Shōgun', { ...serie, episodio: 1 }),
      voce('shogun2', 126308, 'Shōgun', { ...serie, episodio: 2 }),
    ],
  })
  await mockCartella(page)
})

async function apri(page: Page) {
  await page.goto('/streaming')
  await page.getByRole('button', { name: '📂 Collega la cartella dei film' }).click()
  await page.getByRole('link', { name: /^Salute della videoteca/ }).click()
  await expect(page).toHaveURL(/\/streaming\/salute$/)
}

const sezione = (page: Page, titolo: string) => page.getByRole('region', { name: new RegExp(titolo) })

test('la salute della videoteca trova file rotti, formati da convertire, doppioni, sottotitoli ed episodi mancanti', async ({ page }) => {
  await apri(page)

  // In cima, il colpo d'occhio: un riquadro per controllo, che porta alla sua sezione.
  const riepilogo = page.getByRole('navigation', { name: 'Riepilogo della salute' })
  await expect(riepilogo.getByRole('link', { name: 'File rotti: 1' })).toBeVisible()
  await expect(riepilogo.getByRole('link', { name: 'Doppioni: 1' })).toBeVisible()
  await expect(riepilogo.getByRole('link', { name: 'Episodi mancanti: 1' })).toBeVisible()
  await riepilogo.getByRole('link', { name: 'Episodi mancanti: 1' }).click()
  await expect(sezione(page, 'Episodi mancanti')).toBeInViewport()

  const rotti = sezione(page, 'File rotti')
  await expect(rotti.getByRole('listitem')).toHaveCount(1)
  await expect(rotti).toContainText('Rotto.2020.mp4')

  await expect(sezione(page, 'Non si aprono nel browser')).toContainText('The.Secret.of.Kells.2009.mkv')
  // Il file rotto va riscaricato, non riconosciuto: non sta anche lì.
  await expect(sezione(page, 'Da riconoscere')).not.toContainText('Rotto.2020.mp4')

  const doppioni = sezione(page, 'Doppioni')
  const aliens = doppioni.getByRole('list', { name: 'File di Aliens' })
  // Il più grande prima: di solito è quello da tenere.
  await expect(aliens.getByRole('listitem').first()).toContainText('Aliens.1986.mp4')
  await expect(aliens.getByRole('listitem').nth(1)).toContainText('Aliens.1986.copia.mp4')

  // Alien e Shōgun hanno l'italiano accanto; Aliens no. Il file rotto non conta.
  const sottotitoli = sezione(page, 'Senza sottotitoli in italiano')
  // Le due copie di Aliens, ognuna col suo file.
  await expect(sottotitoli).toContainText('Aliens.1986.mp4')
  await expect(sottotitoli).toContainText('Aliens.1986.copia.mp4')
  await expect(sottotitoli).not.toContainText('Shōgun')
  await expect(sottotitoli).not.toContainText('Alien.1979.mp4')
  await expect(sottotitoli).not.toContainText('Rotto')

  // Il terzo episodio è uscito, gli altri sette sono solo annunciati.
  await expect(sezione(page, 'Episodi mancanti').getByRole('list', { name: 'Mancanti di Shōgun' })).toHaveText("Stagione 1: manca l'ep. 3")
})

test('un file rotto si cancella dal disco, dopo averlo chiesto', async ({ page }) => {
  await apri(page)
  const rotti = sezione(page, 'File rotti')
  page.once('dialog', (d) => {
    expect(d.message()).toContain('non si recupera')
    void d.accept()
  })
  await rotti.getByRole('button', { name: 'Cancella dal disco «Rotto.2020.mp4»' }).click()
  await expect(page.getByRole('status').filter({ hasText: '«Rotto.2020.mp4» è stato cancellato dal disco.' })).toBeVisible()
  await expect(rotti).toContainText('✓ Nessun file rotto')
  const sulDisco = await page.evaluate(async () => {
    const film = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Ciak')).getDirectoryHandle('FILM')
    const nomi: string[] = []
    for await (const voce of (film as unknown as { values(): AsyncIterable<FileSystemHandle> }).values()) nomi.push(voce.name)
    return nomi
  })
  expect(sulDisco).not.toContain('Rotto.2020.mp4')
  expect(sulDisco).toContain('Aliens.1986.mp4')
})

test('un file da riconoscere si riconosce da qui, e il titolo scelto si salva', async ({ page }) => {
  await apri(page)
  const daRiconoscere = sezione(page, 'Da riconoscere')
  await expect(daRiconoscere).toContainText('Boh.mp4')
  // Solo ora la ricerca trova qualcosa: aprendo la videoteca il riconoscimento non l'aveva trovato.
  await page.route('**/api/tmdb*', (route) =>
    new URL(route.request().url()).searchParams.get('path') === '/search/multi' ? route.fulfill({ json: { results: [movie(4242, 'Boh, il film')] } }) : route.fallback(),
  )
  await daRiconoscere.getByRole('button', { name: 'Riconosci «Boh.mp4»' }).click()
  const finestra = page.getByRole('dialog', { name: 'Di che titolo è «Boh.mp4»?' })
  await finestra.getByRole('button', { name: 'Cerca', exact: true }).click()
  await finestra.getByRole('button', { name: /Boh, il film/ }).click()
  await expect(page.getByRole('status').filter({ hasText: '«Boh.mp4» ora è «Boh, il film».' })).toBeVisible()
  await expect(daRiconoscere).not.toContainText('Boh.mp4')
})

test('fare spazio: propone ciò che hai finito da tempo, col peso, e il periodo si sceglie', async ({ page }) => {
  // «Da più di due anni» non deve cambiare risposta col giorno in cui gira il test.
  await page.clock.setFixedTime(new Date('2026-11-30T10:00:00Z'))
  await apri(page)
  const spazio = sezione(page, 'Fare spazio sul disco')
  // Alien, finito a gennaio 2025; Aliens è a metà, Shōgun non è finita: restano.
  await expect(spazio.getByRole('listitem')).toHaveCount(1)
  await expect(spazio.getByRole('listitem')).toContainText('Alien')
  await expect(spazio.getByRole('listitem')).toContainText('visto gennaio 2025')
  await expect(spazio.getByRole('status')).toHaveText('Potresti liberare 6 MB')
  // Visto meno di due anni fa: con «due anni» non si propone.
  await spazio.getByRole('button', { name: 'due anni' }).click()
  await expect(spazio).toContainText('✓ Niente da togliere')
  // La scelta si ricorda.
  await page.reload()
  await expect(sezione(page, 'Fare spazio sul disco').getByRole('button', { name: 'due anni' })).toHaveAttribute('aria-pressed', 'true')
})

test('le righe dei file spariti si dimenticano, dopo averlo chiesto; i visti e le fonti non lette restano', async ({ page }) => {
  await apri(page)
  const righe = sezione(page, 'Righe di file spariti')
  await expect(righe.getByRole('listitem')).toHaveCount(2)
  await expect(righe).toContainText('Vecchio.Drive.2019.mp4')
  await expect(righe).toContainText('Google Drive di una volta')
  await expect(righe).toContainText('Spostato.2021.mp4')
  await expect(righe).not.toContainText('Visto.2020.mp4')
  await expect(righe).not.toContainText('Da.Casa.2022.mkv')
  await expect(page.getByRole('navigation', { name: 'Riepilogo della salute' }).getByRole('link', { name: 'Righe di file spariti: 2' })).toBeVisible()

  page.once('dialog', (d) => {
    expect(d.message()).toContain('I file sul disco non si toccano')
    void d.accept()
  })
  await righe.getByRole('button', { name: '🧹 Dimentica le 2 righe' }).click()
  await expect(righe).toContainText('✓ Dimenticate 2 righe.')
  const rimaste = (db.tables.user_streaming ?? []).map((r) => r.drive_file_id)
  expect(rimaste).not.toContain('1AbCdriveVecchio')
  expect(rimaste).not.toContain('loc-spostato')
  expect(rimaste).toContain('loc-visto')
  expect(rimaste).toContain('jf-casa')
  // I file che ci sono restano.
  expect(rimaste).toContain(id('alien'))
})

test('senza una videoteca collegata dice dove collegarla', async ({ page }) => {
  await page.goto('/streaming/salute')
  await expect(page.getByText('Nessuna videoteca collegata')).toBeVisible()
})
