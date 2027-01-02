import { test, expect, type Page, type Route } from '@playwright/test'
import { mockTmdb, mockSupabase, signIn, E2E_USER } from './support/mocks'

// Il server di casa: Jellyfin sul PC col disco dei film, al posto di (o
// accanto a) Google Drive. Ermetico: il server è finto, risponde come
// Jellyfin 10.10 (le forme vengono da un server vero).

const SERVER = 'https://casa.esempio.ts.net'
const FILM = '06006283103f8493628d6b5b9a95da9d'
const PILOTA = '1234567890abcdef1234567890abcdef'
const MKV = '27a641bb7cf83b9b409f4d868d9562d8'
const VTT = 'WEBVTT\n\n00:00:01.000 --> 00:00:04.000\nC’era una volta\n'

interface Richieste {
  hls: URL[]
  mp4: URL[]
  scansioni: number
  elenchi: number
  fermate: URL[]
  sottotitoli: string[]
  // I sottotitoli dentro il file, fermi finché il test non li lascia arrivare.
  estrazioni: Route[]
  accessi: unknown[]
}

const JACK = '3f2504e04f8911d39a0c0305e82c3301'

async function mockJellyfin(page: Page, pgs = false, conEpisodio = false): Promise<Richieste> {
  const richieste: Richieste = { hls: [], mp4: [], fermate: [], accessi: [], scansioni: 0, elenchi: 0, sottotitoli: [], estrazioni: [] }
  const sorgente = (id: string, contenitore: string, nome: string) => ({
    Id: id,
    Path: `E:\\Ciak\\FILM\\${nome.replace(/\.\w+$/, '')}\\${nome}`,
    Container: contenitore,
    Size: 2147483648,
    MediaStreams: [
      { Index: 0, Type: 'Subtitle', Codec: 'subrip', Language: 'ita', IsExternal: true, IsTextSubtitleStream: true, DisplayTitle: 'Italian' },
      { Index: 1, Type: 'Video', Codec: 'h264', BitDepth: 8 },
      { Index: 2, Type: 'Audio', Codec: 'aac', Language: 'eng', IsDefault: true },
      { Index: 3, Type: 'Audio', Codec: 'ac3', Language: 'ita' },
      // Dentro il file: Jellyfin li estrae leggendolo tutto, e l'inglese
      // arriva solo quando il test lo lascia (un MKV enorme). Le altre
      // lingue non si chiedono.
      { Index: 4, Type: 'Subtitle', Codec: 'subrip', Language: 'eng', IsTextSubtitleStream: true, DisplayTitle: 'English' },
      { Index: 5, Type: 'Subtitle', Codec: 'subrip', Language: 'fre', IsTextSubtitleStream: true, DisplayTitle: 'Français' },
      ...(pgs ? [{ Index: 7, Type: 'Subtitle', Codec: 'hdmv_pgs_subtitle', Language: 'ita', IsForced: true }] : []),
      { Index: 6, Type: 'Subtitle', Codec: 'subrip', Language: 'spa', IsTextSubtitleStream: true, DisplayTitle: 'Español' },
    ],
  })
  await page.route(`${SERVER}/**`, async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const p = url.pathname
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' } })
    const json = (dati: unknown) => route.fulfill({ json: dati, headers: { 'Access-Control-Allow-Origin': '*' } })
    if (p === '/Users/AuthenticateByName') {
      richieste.accessi.push(req.postDataJSON())
      return json({ AccessToken: 'TOKEN-CASA', User: { Id: 'utente1', Name: 'ale' } })
    }
    if (p === '/Library/VirtualFolders') return json([{ Name: 'Film', CollectionType: 'movies', Locations: ['E:\\Ciak\\FILM'] }])
    if (p === '/Library/Refresh' && req.method() === 'POST') {
      richieste.scansioni++
      return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*' } })
    }
    if (p === '/ScheduledTasks') {
      // La scansione di una libreria piccola è già finita al primo sguardo.
      return json([{ Key: 'RefreshLibrary', State: 'Idle', LastExecutionResult: { EndTimeUtc: new Date(Date.now() + 1000).toISOString() } }])
    }
    if (p === '/Items') {
      richieste.elenchi++
      return json({
        Items: [
          { Id: FILM, Type: 'Movie', Name: 'Song of the Sea', Path: 'E:\\Ciak\\FILM\\Song of the Sea (2014)\\Song.of.the.Sea.2014.1080p.mp4', DateCreated: '2026-10-01T10:00:00Z' },
          ...(conEpisodio ? [{ Id: PILOTA, Type: 'Episode', Name: 'Pilot', Path: 'E:\\Ciak\\Serie\\Breaking Bad (2008)\\Season 1\\Breaking.Bad.S01E01.DVD.mkv' }] : []),
          conEpisodio ? { Id: MKV, Type: 'Episode', Name: 'Blood Money', Path: 'E:\\Ciak\\Serie\\Breaking Bad (2008)\\Season 5\\Breaking.Bad.S05E09.Blood.Money.BluRay.mkv', DateCreated: '2026-10-02T10:00:00Z' } :
          { Id: MKV, Type: 'Movie', Name: 'The Secret of Kells', Path: 'E:\\Ciak\\FILM\\The Secret of Kells (2009)\\The.Secret.of.Kells.2009.mkv', DateCreated: '2026-10-02T10:00:00Z' },
        ],
        TotalRecordCount: conEpisodio ? 3 : 2,
      })
    }
    if (p === `/Users/utente1/Items/${FILM}`) {
      return json({
        Id: FILM,
        MediaSources: [sorgente(FILM, 'mov,mp4,m4a', 'Song.of.the.Sea.2014.1080p.mp4')],
        // Le miniature per la barra del tempo, come le prepara Jellyfin.
        Trickplay: { [FILM]: { '320': { Width: 320, Height: 180, TileWidth: 10, TileHeight: 10, ThumbnailCount: 360, Interval: 10000 } } },
        // I capitoli del file, come li legge Jellyfin (in tick da 100 ns).
        Chapters: [
          { StartPositionTicks: 0, Name: 'Il faro' },
          { StartPositionTicks: 1200 * 10_000_000, Name: 'La tempesta' },
          { StartPositionTicks: 2400 * 10_000_000, Name: 'Il mare' },
        ],
      })
    }
    if (p === `/Users/utente1/Items/${JACK}`) {
      return json({
        Id: JACK,
        MediaSources: [
          {
            Id: JACK,
            Path: 'E:\\Ciak\\Cartoni\\Samurai Jack\\Season 1\\Samurai.Jack.S01E01.I.The.Beginning.avi',
            Container: 'avi',
            Size: 183500800,
            MediaStreams: [
              { Index: 0, Type: 'Video', Codec: 'mpeg4', BitDepth: 8, BitRate: 878000 },
              { Index: 1, Type: 'Audio', Codec: 'mp3', Language: 'eng' },
            ],
          },
        ],
      })
    }
    if (p === `/Users/utente1/Items/${MKV}`) return json({ Id: MKV, MediaSources: [sorgente(MKV, 'mkv', 'The.Secret.of.Kells.2009.mkv')] })
    const sottotitolo = /\/Subtitles\/(\d+)\/0\/Stream\.vtt$/.exec(p)
    if (sottotitolo) richieste.sottotitoli.push(sottotitolo[1])
    if (sottotitolo && sottotitolo[1] !== '0') return void richieste.estrazioni.push(route)
    if (/\/Subtitles\/0\/0\/Stream\.vtt$/.test(p)) return route.fulfill({ body: VTT, contentType: 'text/vtt', headers: { 'Access-Control-Allow-Origin': '*' } })
    // L'HLS come lo manda Jellyfin: l'indice porta a una traccia, la traccia
    // ai pezzi, che restano «in arrivo» come una conversione appena partita.
    // Un indice vuoto, ora, Ciak lo tratta da errore (lo è).
    const m3u8 = (body: string) => route.fulfill({ body, contentType: 'application/vnd.apple.mpegurl', headers: { 'Access-Control-Allow-Origin': '*' } })
    if (p.endsWith('/master.m3u8')) {
      richieste.hls.push(url)
      return m3u8(`#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=8000000,CODECS="avc1.640028,mp4a.40.2"\nmain.m3u8?${url.searchParams.toString()}\n`)
    }
    if (p.endsWith('/main.m3u8')) {
      return m3u8('#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:6\n#EXT-X-PLAYLIST-TYPE:VOD\n#EXT-X-MAP:URI="pezzi/init.mp4"\n#EXTINF:6.0,\npezzi/0.mp4\n#EXT-X-ENDLIST\n')
    }
    if (p.includes('/pezzi/')) return
    if (p === '/Videos/ActiveEncodings') {
      richieste.fermate.push(url)
      return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*' } })
    }
    // La conversione in un MP4 solo, per «Salva in Ciak».
    if (p.endsWith('/stream.mp4')) {
      richieste.mp4.push(url)
      return route.fulfill({ body: Buffer.alloc(4096), contentType: 'video/mp4', headers: { 'Access-Control-Allow-Origin': '*' } })
    }
    // I pezzi del file per l'impronta di OpenSubtitles (64 KB all'inizio e alla fine).
    if (p.endsWith('/stream') && req.headers()['range']) {
      return route.fulfill({ status: 206, body: Buffer.alloc(65536, 7), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Range': 'bytes 0-65535/183500800' } })
    }
    // Il file vero e proprio: resta «in caricamento» per tutto il test.
    if (p.endsWith('/stream')) return
    return route.fulfill({ status: 404, body: '' })
  })
  return richieste
}

async function collega(page: Page) {
  await page.goto('/streaming')
  await compilaCollegamento(page)
}

async function compilaCollegamento(page: Page) {
  await page.getByRole('button', { name: '🏠 Collega il server di casa' }).click()
  await page.getByLabel('Indirizzo del server').fill('casa.esempio.ts.net/')
  await page.getByLabel('Utente di Jellyfin').fill('ale')
  await page.getByLabel('Password').fill('segreta')
  await page.getByRole('form', { name: 'Collega il server di casa' }).getByRole('button', { name: /Collega il server di casa/ }).click()
}

test.beforeEach(async ({ page }) => {
  await signIn(page)
  // Questi test descrivono l'elenco a righe (titoli, pulsanti accanto, serie
  // che si aprono): lo scelgono, come farebbe chi lo preferisce. La parete di
  // locandine, che è quella di partenza, ha i suoi test in griglia.spec.ts.
  await page.addInitScript(() => localStorage.setItem('ciak:videoteca-forma', JSON.stringify('lista')))
  await mockTmdb(page)
})

async function videotecaGrande(page: Page, quanti: number, conSaga = false) {
  await mockSupabase(page)
  await mockJellyfin(page)
  const film = Array.from({ length: quanti }, (_, i) => {
    const nome = 'Campione' + String(i).padStart(5, '0')
    return {
      Id: (i + 1).toString(16).padStart(32, '0'), Type: 'Movie', Name: nome,
      Path: `E:/Ciak/FILM/${conSaga && i < 2 ? 'Alien Collection' : `${nome} (2014)`}/${nome}.mp4`,
      DateCreated: '2026-10-01T10:00:00Z',
    }
  })
  await page.route(`${SERVER}/Items?**`, (route) => {
    if (route.request().method() !== 'GET') return route.fallback()
    const q = new URL(route.request().url()).searchParams
    const inizio = Number(q.get('StartIndex') ?? 0)
    const limite = Number(q.get('Limit') ?? film.length)
    return route.fulfill({
      json: { Items: film.slice(inizio, inizio + limite), TotalRecordCount: film.length },
      headers: { 'Access-Control-Allow-Origin': '*' },
    })
  })
  await collega(page)
  return page.getByRole('list', { name: 'Video della videoteca' }).locator(':scope > li')
}

test('6000 film in elenco: ricerca e scorrimento raggiungono anche gli ultimi titoli', async ({ page }) => {
  const righe = await videotecaGrande(page, 6000)
  await expect(righe.first()).toContainText('Campione00000', { timeout: 15_000 })
  expect(await righe.count()).toBeLessThan(80)
  const cerca = page.getByRole('searchbox', { name: 'Cerca nella videoteca' })
  await cerca.fill('Campione05999')
  await expect(righe).toHaveCount(1)
  await expect(righe.first()).toContainText('Campione05999')
  await cerca.clear()
  await expect(righe.first()).toHaveAttribute('aria-setsize', '6000')
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(righe.last()).toHaveAttribute('aria-posinset', '6000')
  await expect(righe.last()).toContainText('Campione05999')
  await expect(righe.last()).toBeInViewport()
  await righe.last().getByRole('button', { name: /Campione05999/ }).click()
  await expect(page).toHaveURL(/\/streaming\/jf-00000000000000000000000000001770$/)
})

test('dopo lo scorrimento Tab prosegue dal film che ha il focus', async ({ page }) => {
  const righe = await videotecaGrande(page, 120)
  const modifica = righe.first().getByRole('button', { name: 'Scegli il titolo' })
  await modifica.focus()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(righe.last()).toHaveAttribute('aria-posinset', '120')
  await expect(modifica).toBeFocused()
  await page.keyboard.press('Tab')
  const secondo = page.getByRole('button', { name: /Campione00001/ })
  await expect(secondo).toBeFocused()
  await expect(secondo).toBeInViewport()
})

test('la saga aperta resta espansa dopo lo scorrimento su schermo stretto', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const righe = await videotecaGrande(page, 120, true)
  const saga = righe.first().getByRole('button', { name: /Alien/ })
  await saga.click()
  const film = righe.first().getByRole('list', { name: /Film di Alien/ })
  await expect(film.getByRole('listitem')).toHaveCount(2)
  const distanza = () => righe.evaluateAll(([prima, seconda]) =>
    Math.abs(seconda.getBoundingClientRect().top - prima.getBoundingClientRect().bottom))
  await expect.poll(distanza).toBeLessThan(1)
  // Portiamo il focus fuori dalla saga per verificare anche lo smontaggio della riga.
  await page.getByRole('searchbox', { name: 'Cerca nella videoteca' }).focus()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(righe.last()).toHaveAttribute('aria-posinset', '119')
  await expect(saga).toHaveCount(0)
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(saga).toHaveAttribute('aria-expanded', 'true')
  await expect(film).toBeVisible()
  await saga.click()
  await expect(film).toHaveCount(0)
  await expect.poll(distanza).toBeLessThan(1)
})

// Il primo avvio di Vite non deve consumare il tempo per collegamento, ricarica e scollegamento.
const conVideoteca = test.extend<{ richieste: Awaited<ReturnType<typeof mockJellyfin>> }>({
  richieste: [async ({ page }, use) => {
    await mockSupabase(page)
    const richieste = await mockJellyfin(page)
    const risposta = await page.goto('/streaming')
    expect(risposta?.status()).toBe(200)
    await expect(page.getByRole('button', { name: '🏠 Collega il server di casa' })).toBeVisible({ timeout: 30_000 })
    await use(richieste)
  }, { timeout: 30_000 }],
})

conVideoteca('collegato il server di casa, la videoteca mostra i suoi film, MKV compresi', async ({ page, richieste }) => {
  await compilaCollegamento(page)

  // Le cartelle del disco fanno da titolo, come quelle di Drive; l'MKV c'è,
  // perché lo converte Jellyfin.
  await expect(page.getByRole('button', { name: /Song of the Sea \(2014\)/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /The Secret of Kells \(2009\)/ })).toBeVisible()
  await expect(page.getByText(/nascost/)).toHaveCount(0)
  expect(richieste.accessi).toEqual([{ Username: 'ale', Pw: 'segreta' }])
  // Resta solo il token, mai la password.
  const salvato = await page.evaluate(() => localStorage.getItem('ciak:jellyfin') ?? '')
  expect(JSON.parse(salvato)).toMatchObject({ url: SERVER, token: 'TOKEN-CASA' })
  expect(salvato).not.toContain('segreta')

  // Ricaricando la pagina il collegamento resta, e si può togliere.
  await page.reload()
  await expect(page.getByRole('button', { name: /Song of the Sea \(2014\)/ })).toBeVisible()
  // Le azioni rare stanno nel menu «⋯ Altro».
  await page.getByRole('button', { name: '⋯ Altro' }).click()
  await page.getByRole('button', { name: 'Scollega il server da questo dispositivo' }).click()
  await expect(page.getByRole('button', { name: '🏠 Collega il server di casa' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('ciak:jellyfin'))).toBeNull()
})

// Le copie della videoteca stavano in localStorage: con seimila file erano
// cinque milioni di caratteri, quanto tutto il suo spazio. La copia dei titoli
// non si salvava più, e riaprendo l'elenco diceva «non riconosciuto» a quasi
// tutto finché il NAS non rispondeva. Ora stanno in IndexedDB.
const riconosciuto = (id: string, tmdb: number, titolo: string) => ({
  id: `s-${id}`, user_id: E2E_USER.id, drive_file_id: `jf-${id}`, nome_file: null, tmdb_id: tmdb, media_type: 'movie', titolo,
  poster_path: null, stagione: null, episodio: null, abbinato_a_mano: false, posizione: 0, durata: null, secondi_visti: 0, visto_il: null,
})

test('riaprendo la videoteca i titoli riconosciuti ci sono subito, anche se database e server di casa tardano', async ({ page }) => {

  // Il titolo dal catalogo («Titolo 110416» nel finto TMDB) lo dà solo la riga
  // in archivio: senza, la riga si chiama come la cartella.
  await mockSupabase(page, { user_streaming: [riconosciuto(FILM, 110416, 'Song of the Sea'), riconosciuto(MKV, 26963, 'The Secret of Kells')] })
  await mockJellyfin(page)
  await collega(page)
  await expect(page.getByText('Titolo 110416')).toBeVisible()
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('ciak:offline:videoteca')))).toEqual([])

  // Ora né il database né il server di casa rispondono.
  await page.route('**/rest/v1/user_streaming**', () => {})
  await page.route(`${SERVER}/Items**`, () => {})
  await page.reload()
  await expect(page.getByText(/Copia dell’elenco salvata/)).toBeVisible()
  await expect(page.getByText('Titolo 110416')).toBeVisible()
  await expect(page.getByText(/Non riconosciuto/)).toHaveCount(0)
})

test('il server di casa si collega una volta sola: va nell’account, e un dispositivo nuovo lo trova lì', async ({ page }) => {
  // Prima stava solo nel browser: il PC del salotto appena installato chiedeva
  // di nuovo utente e password.
  const db = await mockSupabase(page)
  const richieste = await mockJellyfin(page)
  await collega(page)
  await expect(page.getByRole('button', { name: /Song of the Sea \(2014\)/ })).toBeVisible()
  await expect.poll(() => db.tables.user_server_casa?.[0]).toMatchObject({ user_id: E2E_USER.id, url: SERVER, token: 'TOKEN-CASA', jellyfin_user_id: 'utente1' })
  // Mai la password.
  expect(JSON.stringify(db.tables.user_server_casa)).not.toContain('segreta')

  // Un dispositivo nuovo: il browser non sa niente, l'account sì.
  await page.evaluate(() => localStorage.removeItem('ciak:jellyfin'))
  await page.reload()
  await expect(page.getByRole('button', { name: /Song of the Sea \(2014\)/ })).toBeVisible()
  expect(richieste.accessi).toHaveLength(1)
  await expect(page.getByRole('button', { name: '🏠 Collega il server di casa' })).toHaveCount(0)
})

test('scollegato da un dispositivo, lì non si ricollega da solo; «ovunque» lo toglie anche dall’account', async ({ page }) => {
  const db = await mockSupabase(page, {
    user_server_casa: [{ user_id: E2E_USER.id, url: SERVER, token: 'TOKEN-CASA', jellyfin_user_id: 'utente1', utente: 'ale', dispositivo: 'ciak-salotto' }],
  })
  await mockJellyfin(page)
  await page.goto('/streaming')
  await expect(page.getByRole('button', { name: /Song of the Sea \(2014\)/ })).toBeVisible()
  // Lo stesso dispositivo per Jellyfin, da qualunque parte si entri.
  expect(await page.evaluate(() => localStorage.getItem('ciak:jellyfin-dispositivo'))).toBe('ciak-salotto')

  await page.getByRole('button', { name: '⋯ Altro' }).click()
  await page.getByRole('button', { name: 'Scollega il server da questo dispositivo' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: '🏠 Collega il server di casa' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Song of the Sea \(2014\)/ })).toHaveCount(0)
  expect(db.tables.user_server_casa).toHaveLength(1)

  // Ricollegato a mano, poi tolto ovunque: via dall'account.
  await page.getByRole('button', { name: '🏠 Collega il server di casa' }).click()
  await page.getByLabel('Indirizzo del server').fill(SERVER)
  await page.getByLabel('Utente di Jellyfin').fill('ale')
  await page.getByLabel('Password').fill('segreta')
  await page.getByRole('form', { name: 'Collega il server di casa' }).getByRole('button', { name: /Collega il server di casa/ }).click()
  await expect(page.getByRole('button', { name: /Song of the Sea \(2014\)/ })).toBeVisible()
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: '⋯ Altro' }).click()
  await page.getByRole('button', { name: 'Scollega il server ovunque' }).click()
  await expect(page.getByRole('button', { name: '🏠 Collega il server di casa' })).toBeVisible()
  await expect.poll(() => db.tables.user_server_casa?.length ?? 0).toBe(0)
})

test('se un altro dispositivo si è ricollegato, l’accesso vecchio si cambia da solo con quello nuovo dell’account', async ({ page }) => {
  await mockSupabase(page, {
    user_server_casa: [{ user_id: E2E_USER.id, url: SERVER, token: 'TOKEN-NUOVO', jellyfin_user_id: 'utente1', utente: 'ale', dispositivo: 'ciak-salotto' }],
  })
  await mockJellyfin(page)
  // Jellyfin non riconosce più il token vecchio.
  await page.route(`${SERVER}/Items**`, (route) =>
    (route.request().headers()['authorization'] ?? '').includes('TOKEN-VECCHIO')
      ? route.fulfill({ status: 401, headers: { 'Access-Control-Allow-Origin': '*' } })
      : route.fallback(),
  )
  await page.addInitScript(
    ([url]) => localStorage.setItem('ciak:jellyfin', JSON.stringify({ url, token: 'TOKEN-VECCHIO', userId: 'utente1', utente: 'ale' })),
    [SERVER],
  )
  await page.goto('/streaming')
  await expect(page.getByRole('button', { name: /Song of the Sea \(2014\)/ })).toBeVisible()
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('ciak:jellyfin'))) ?? '{}')).toMatchObject({ token: 'TOKEN-NUOVO' })
})

test('un film a episodi che Jellyfin tiene come versioni (Memories) è un film solo, con tutte le sue parti', async ({ page }) => {
  // Le tre parti di Memories: per Jellyfin un film solo con tre versioni.
  const MEMORIES = 'c'.repeat(32)
  const parti = ['01 - Magnetic Rose', '02 - Stink Bomb', '03 - Cannon Fodder'].map((nome, i) => ({ id: String(i + 1).repeat(32), nome }))
  const percorso = (nome: string) => `E:\\Ciak\\ANIME\\Memories (1995)\\Memories (1995) - ${nome}.mkv`
  await mockSupabase(page, {
    user_streaming: parti.map((p) => ({
      user_id: E2E_USER.id, drive_file_id: `jf-${p.id}`, nome_file: `Memories (1995) - ${p.nome}.mkv`, tmdb_id: 42994, media_type: 'movie', titolo: 'Memories',
      poster_path: '/memories.jpg', stagione: null, episodio: null, abbinato_a_mano: true, posizione: 0, durata: null, secondi_visti: 0, visto_il: null,
    })),
  })
  await mockJellyfin(page)
  const campi: string[] = []
  await page.route(`${SERVER}/**`, async (route) => {
    const url = new URL(route.request().url())
    const json = (dati: unknown) => route.fulfill({ json: dati, headers: { 'Access-Control-Allow-Origin': '*' } })
    if (url.pathname === '/Items') {
      campi.push(url.searchParams.get('Fields') ?? '')
      return json({ Items: [{ Id: MEMORIES, Type: 'Movie', Name: 'Memories', Path: percorso(parti[0].nome), MediaSourceCount: 3 }], TotalRecordCount: 1 })
    }
    if (url.pathname === `/Users/utente1/Items/${MEMORIES}`) return json({ Id: MEMORIES, MediaSources: parti.map((p) => ({ Id: p.id, Path: percorso(p.nome) })) })
    return route.fallback()
  })
  await collega(page)

  // Un film solo, in tre parti: una riga che si apre, non tre «Memories» uguali
  // (né tre custodie uguali sullo scaffale della Cineteca). Dentro, ogni parte
  // dice quale è. (Il titolo lo dà il catalogo, quello di prova lo chiama
  // «Titolo 42994».)
  await page.getByRole('button', { name: /Film in 3 parti/ }).click()
  for (const p of parti) await expect(page.getByRole('button', { name: new RegExp(` · ${p.nome}`) })).toBeVisible()
  expect(campi[0]).toContain('MediaSourceCount')
  // Ogni parte apre la sua versione.
  await page.getByRole('button', { name: / · 02 - Stink Bomb/ }).click()
  await expect(page).toHaveURL(new RegExp(`/streaming/jf-${parti[1].id}$`))
})

test('un video di YouTube del server di casa ha per copertina quella del gioco, se no l’immagine che Jellyfin ha per lui', async ({ page }) => {
  const OUTLAST = 'd'.repeat(32)
  const SENZA = 'e'.repeat(32)
  const DEATH = 'f'.repeat(32)
  await mockSupabase(page)
  await mockJellyfin(page)
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  // Le copertine dei giochi (SteamGridDB, dal NAS): Scorn e Death Stranding 2 ce l'hanno, Outlast 2 no.
  const giochi: Record<string, string> = { SCORN: 'https://cdn2.steamgriddb.com/grid/scorn.png', 'DEATH STRANDING 2': 'https://cdn2.steamgriddb.com/grid/ds2.png' }
  const chiestiGiochi: string[] = []
  await page.route('**/api/copertina-gioco*', async (route) => {
    const nome = new URL(route.request().url()).searchParams.get('nome') ?? ''
    chiestiGiochi.push(nome)
    await route.fulfill({ json: { url: giochi[nome] ?? null } })
  })
  await page.route('https://cdn2.steamgriddb.com/**', (route) => route.fulfill({ body: png, contentType: 'image/png' }))
  const chiesteImmagini: string[] = []
  await page.route(`${SERVER}/**`, async (route) => {
    const url = new URL(route.request().url())
    const json = (dati: unknown) => route.fulfill({ json: dati, headers: { 'Access-Control-Allow-Origin': '*' } })
    if (url.pathname === '/Library/VirtualFolders') return json([{ Name: 'YouTube', CollectionType: 'homevideos', Locations: ['/data/Youtube'] }])
    if (url.pathname === '/Items' && url.searchParams.get('Ids')) {
      chiesteImmagini.push(url.searchParams.get('Ids') ?? '')
      return json({ Items: [{ Id: OUTLAST, ImageTags: { Primary: 'tag1' } }, { Id: SENZA, ImageTags: {} }, { Id: DEATH, ImageTags: { Primary: 'tag2' } }] })
    }
    if (url.pathname === '/Items') {
      return json({
        Items: [
          { Id: OUTLAST, Type: 'Video', Name: 'Outlast 2', Path: '/data/Youtube/Giochi/Outlast 2 Full Game Walkthrough [pnvFiYTsaYk].mkv' },
          { Id: SENZA, Type: 'Video', Name: 'Scorn', Path: '/data/Youtube/Giochi/SCORN Walkthrough [2D_kF0xWabc].mkv' },
          { Id: DEATH, Type: 'Video', Name: 'Death Stranding 2', Path: '/data/Youtube/Giochi/DEATH STRANDING 2 Gameplay Walkthrough FULL GAME [4K 60FPS PS5 PRO] - No Commentary [abcdefghijk].mkv' },
        ],
        TotalRecordCount: 3,
      })
    }
    // Una vera immagine da 1×1: con un errore il riquadro tornerebbe al titolo scritto.
    if (url.pathname.endsWith('/Images/Primary')) return route.fulfill({ body: png, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' } })
    return route.fallback()
  })
  await collega(page)

  // I tre video della cartella «Giochi» stanno insieme: si apre la cartella.
  await page.getByRole('button', { name: /^Giochi ▸/ }).click()
  await expect(page.getByTitle(/Outlast 2 Full Game Walkthrough/)).toBeVisible()
  // Il gioco vince sul fotogramma di Jellyfin; senza gioco trovato resta Jellyfin.
  // Death Stranding 2 è il primo della cartella: la sua copertina è anche quella della cartella.
  await expect(page.locator('img[src="https://cdn2.steamgriddb.com/grid/ds2.png"]')).toHaveCount(2)
  await expect(page.locator('img[src="https://cdn2.steamgriddb.com/grid/scorn.png"]')).toBeVisible()
  await expect(page.locator(`img[src*="/Items/${OUTLAST}/Images/Primary"]`)).toBeVisible()
  await expect(page.locator(`img[src*="/Items/${DEATH}/Images/Primary"]`)).toHaveCount(0)
  // Una richiesta sola per sapere chi ha un'immagine su Jellyfin; un gioco una volta.
  expect(chiesteImmagini).toEqual([[OUTLAST, SENZA, DEATH].sort().join(',')])
  expect([...chiestiGiochi].sort()).toEqual(['DEATH STRANDING 2', 'Outlast 2', 'SCORN'])
})

test('PGS su richiesta, anche quando il testo arriva dopo, poi si torna al file diretto', async ({ page }) => {
  await mockSupabase(page)
  const richieste = await mockJellyfin(page, true)
  await collega(page)
  await page.getByRole('button', { name: /Song of the Sea/ }).click()
  const mostra = page.getByRole('combobox', { name: 'Mostra' })
  await expect(mostra.locator('option')).toHaveText(['Nessun sottotitolo', 'Italiano', 'Italiano · PGS 7 · solo cartelli'])
  expect(richieste.hls).toHaveLength(0)
  await mostra.selectOption({ index: 2 })
  await expect.poll(() => richieste.hls[0]?.searchParams.get('SubtitleStreamIndex')).toBe('7')
  expect(richieste.hls[0].searchParams.get('SubtitleMethod')).toBe('Encode')
  await expect.poll(() => richieste.estrazioni.length).toBeGreaterThan(0)
  for (const r of richieste.estrazioni) {
    await r.fulfill({ body: VTT, contentType: 'text/vtt', headers: { 'Access-Control-Allow-Origin': '*' } })
  }
  await expect(mostra.locator('option:checked')).toHaveText(/PGS 7/)
  await expect(mostra.locator('option')).toHaveCount(4)
  await expect(mostra).toHaveValue('2')
  expect(richieste.sottotitoli).not.toContain('7')
  await mostra.selectOption({ label: 'Italiano' })
  await expect(page.locator('video')).toHaveAttribute('src', /stream\?static=true/)
  await expect.poll(() => richieste.fermate.length).toBeGreaterThan(0)
})

test('un MP4 parte diretto dal server, coi sottotitoli; un’altra lingua passa alla conversione', async ({ page }) => {
  const db = await mockSupabase(page)
  const richieste = await mockJellyfin(page)
  await collega(page)
  await page.getByRole('button', { name: /Song of the Sea \(2014\)/ }).click()
  await expect(page).toHaveURL(new RegExp(`/streaming/jf-${FILM}$`))

  // Il file così com'è, col token: niente Drive, niente iframe.
  const video = page.locator('video')
  await expect(video).toHaveAttribute('src', `${SERVER}/Videos/${FILM}/stream?static=true&ApiKey=TOKEN-CASA&api_key=TOKEN-CASA`)
  await expect(page.locator('iframe')).toHaveCount(0)
  // Il file arriva com'è, in qualità normale: niente bollino, non c'è niente da dire.
  await expect(page.getByRole('button', { name: /^Come arriva il video/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Usa il lettore di Drive/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Scarica per l'offline/ })).toHaveCount(0)

  // Il sottotitolo accanto al file, dal server.
  await expect(page.getByText(/Italiano · dalla cartella/)).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Mostra' }).locator('option')).toHaveText(['Nessun sottotitolo', 'Italiano'])
  // Il file diretto viene da un'altra origine: la modalità notte lo richiede
  // col CORS (lo stesso file, da dove si era), così il suono si elabora.
  const notte = page.getByRole('button', { name: 'Modalità notte' })
  await expect(notte).toBeEnabled()
  await expect(video).not.toHaveAttribute('crossorigin')
  await notte.click()
  await expect(notte).toHaveAttribute('aria-pressed', 'true')
  await expect(video).toHaveAttribute('crossorigin', 'anonymous')
  await expect(video).toHaveAttribute('src', `${SERVER}/Videos/${FILM}/stream?static=true&ApiKey=TOKEN-CASA&api_key=TOKEN-CASA`)
  await notte.click()
  await expect(video).not.toHaveAttribute('crossorigin')

  // Le lingue del file: l'inglese si sente da sé, l'italiano (Dolby) lo
  // converte Jellyfin, ripartendo dallo stesso punto.
  await page.getByRole('button', { name: 'Audio: Inglese. Cambia lingua' }).click()
  await page.getByRole('group', { name: "Lingua dell'audio" }).getByRole('button', { name: 'Italiano' }).click()
  await expect.poll(() => richieste.hls.length).toBeGreaterThan(0)
  const hls = richieste.hls[0]
  expect(hls.pathname).toBe(`/Videos/${FILM}/master.m3u8`)
  expect(hls.searchParams.get('AudioStreamIndex')).toBe('3')
  expect(hls.searchParams.get('ApiKey')).toBe('TOKEN-CASA')
  expect(hls.searchParams.get('api_key')).toBe('TOKEN-CASA')
  await expect(video).toHaveAttribute('src', /^blob:/)
  await expect(page.getByRole('button', { name: 'Audio: Italiano. Cambia lingua' })).toBeVisible()
  // Convertito, arriva a pezzi a Ciak stesso: la modalità notte si può.
  await expect(page.getByRole('button', { name: 'Modalità notte' })).toBeEnabled()

  // Tornando all'inglese la conversione si ferma: il PC non lavora per niente.
  await page.getByRole('button', { name: 'Audio: Italiano. Cambia lingua' }).click()
  await page.getByRole('group', { name: "Lingua dell'audio" }).getByRole('button', { name: 'Inglese' }).click()
  await expect(video).toHaveAttribute('src', /stream\?static=true/)
  await expect.poll(() => richieste.fermate.length).toBeGreaterThan(0)
  expect(richieste.fermate[0].searchParams.get('playSessionId')).toBe(hls.searchParams.get('PlaySessionId'))

  // L'archivio funziona come con Drive: il file si lega al suo id «jf-».
  await expect.poll(() => db.writes.some((w) => w.table === 'user_streaming' && JSON.stringify(w.body).includes(`jf-${FILM}`))).toBe(true)
})

test('modalità notte col file diretto: se il server di casa non concede il CORS, si passa alla conversione', async ({ page }) => {
  await mockSupabase(page)
  const richieste = await mockJellyfin(page)
  // Un Jellyfin senza CORS per il file: il browser lo rifiuta a un <video>
  // che lo chiede col CORS.
  await page.route(`${SERVER}/Videos/${FILM}/stream?*`, (route) =>
    route.request().headers()['range'] ? route.fallback() : route.fulfill({ status: 200, body: Buffer.alloc(1024), contentType: 'video/mp4' }),
  )
  await page.addInitScript(() => localStorage.setItem('ciak:modalita-notte', 'true'))
  await collega(page)
  await page.getByRole('button', { name: /Song of the Sea \(2014\)/ }).click()
  await expect(page).toHaveURL(new RegExp(`/streaming/jf-${FILM}$`))
  await expect.poll(() => richieste.hls.length).toBeGreaterThan(0)
  await expect(page.locator('video')).toHaveAttribute('src', /^blob:/)
  // Convertito arriva da Ciak stesso: la modalità notte resta accesa.
  await expect(page.getByRole('button', { name: 'Modalità notte' })).toHaveAttribute('aria-pressed', 'true')
})

test('sopra la barra del tempo, le miniature che Jellyfin ha preparato', async ({ page }) => {
  await mockSupabase(page)
  await mockJellyfin(page)
  await collega(page)
  await page.getByRole('button', { name: /Song of the Sea \(2014\)/ }).click()
  await expect(page).toHaveURL(new RegExp(`/streaming/jf-${FILM}$`))
  await expect(page.locator('video')).toHaveAttribute('src', /stream\?static=true/)
  await page.evaluate(() => {
    const v = document.querySelector('video') as HTMLVideoElement
    Object.defineProperty(v, 'duration', { configurable: true, get: () => 3600 })
    v.dispatchEvent(new Event('durationchange'))
  })
  const barra = page.getByRole('slider', { name: 'Avanzamento' })
  await expect(barra).toBeEnabled()
  // A metà: il lettore qui sta più in basso, e hover() lo porta in vista.
  await barra.hover()
  await expect(page.getByRole('img', { name: 'Anteprima a 30:00' })).toBeVisible()
  // La miniatura 180 sta nel secondo mosaico: niente secondo video dal server.
  await expect(page.getByTestId('anteprima-mosaico')).toHaveAttribute('style', new RegExp(`/Videos/${FILM}/Trickplay/320/1\\.jpg\\?MediaSourceId=${FILM}`))
  await expect(page.getByTestId('anteprima-video')).toHaveCount(0)
  // Il nome del capitolo in cui cade il punto, nell'anteprima.
  await expect(page.getByRole('img', { name: 'Anteprima a 30:00, La tempesta' })).toBeVisible()
})

test('i capitoli del file sono tacche sulla barra del tempo, e una tacca porta al suo capitolo', async ({ page }) => {
  await mockSupabase(page)
  await mockJellyfin(page)
  await collega(page)
  await page.getByRole('button', { name: /Song of the Sea \(2014\)/ }).click()
  await expect(page.locator('video')).toHaveAttribute('src', /stream\?static=true/)
  await page.evaluate(() => {
    const v = document.querySelector('video') as HTMLVideoElement & { salto?: number }
    Object.defineProperty(v, 'duration', { configurable: true, get: () => 3600 })
    Object.defineProperty(v, 'currentTime', { configurable: true, get: () => 0, set: (t: number) => (v.salto = t) })
    v.dispatchEvent(new Event('durationchange'))
  })
  const capitoli = page.getByRole('group', { name: 'Capitoli' })
  await expect(capitoli.getByRole('button')).toHaveText(['', '', ''])
  await expect(capitoli.getByRole('button', { name: 'Capitolo: La tempesta' })).toBeVisible()
  await capitoli.getByRole('button', { name: 'Capitolo: La tempesta' }).click()
  expect(await page.evaluate(() => (document.querySelector('video') as HTMLVideoElement & { salto?: number }).salto)).toBe(1200)
})

test('un MKV si apre già convertito dal server', async ({ page }) => {
  await mockSupabase(page)
  const richieste = await mockJellyfin(page)
  await collega(page)
  await page.getByRole('button', { name: /The Secret of Kells \(2009\)/ }).click()
  await expect.poll(() => richieste.hls.length).toBeGreaterThan(0)
  // La prima lingua del file, chiesta per nome: è quella che si sentirebbe.
  expect(richieste.hls[0].searchParams.get('AudioStreamIndex')).toBe('2')
  // hls.js riempie il <video> da sé (un indirizzo blob:), non col file.
  await expect(page.locator('video')).toHaveAttribute('src', /^blob:/)
  await expect(page.getByText(/Jellyfin converte il video al volo/)).toBeVisible()
  // Il video di questo MKV è H.264: Jellyfin cambia l'involucro ma l'immagine
  // arriva com'è. È il caso normale: niente bollino sopra il film.
  await page.getByRole('button', { name: 'Pausa o riprendi' }).hover({ position: { x: 300, y: 200 } })
  await expect(page.getByRole('button', { name: /^Come arriva il video/ })).toHaveCount(0)
})

test('un file che Jellyfin non sa leggere (torrent non finito) lo si dice, senza provare a convertirlo', async ({ page }) => {
  await mockSupabase(page)
  const richieste = await mockJellyfin(page)
  // Come risponde Jellyfin quando ffprobe fallisce: la sorgente c'è, i flussi no.
  await page.route(`${SERVER}/Users/utente1/Items/${MKV}`, (route) =>
    route.fulfill({
      json: { Id: MKV, MediaSources: [{ Id: MKV, Path: 'E:\\Ciak\\FILM\\The Secret of Kells (2009)\\The.Secret.of.Kells.2009.mkv', Container: 'mkv', MediaStreams: [] }] },
      headers: { 'Access-Control-Allow-Origin': '*' },
    }),
  )
  await collega(page)
  await page.getByRole('button', { name: /The Secret of Kells \(2009\)/ }).click()
  await expect(page.getByText(/non riesce a leggere «The\.Secret\.of\.Kells\.2009\.mkv».*Forza ricontrollo/)).toBeVisible()
  expect(richieste.hls).toHaveLength(0)
})

test('l’indice del video rifiutato da Jellyfin si dice subito col codice, senza incolpare il PC spento', async ({ page }) => {
  await mockSupabase(page)
  await mockJellyfin(page)
  // Jellyfin 10.11 che non accetta la chiave: 401 sull'indice, e basta.
  await page.route(`${SERVER}/Videos/${MKV}/master.m3u8**`, (route) =>
    route.fulfill({ status: 401, body: '', headers: { 'Access-Control-Allow-Origin': '*' } }),
  )
  await collega(page)
  await page.getByRole('button', { name: /The Secret of Kells \(2009\)/ }).click()
  // Ben prima dei venti secondi del guardiano dell'avvio.
  await expect(page.getByText(/HTTP 401/)).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText(/il PC è acceso/)).toHaveCount(0)
})

test('col PC spento lo si dice, invece di una pagina vuota', async ({ page }) => {
  await mockSupabase(page)
  await mockJellyfin(page)
  await collega(page)
  await expect(page.getByRole('button', { name: /Song of the Sea \(2014\)/ })).toBeVisible()
  await page.unroute(`${SERVER}/**`)
  await page.route(`${SERVER}/**`, (route) => route.abort('connectionrefused'))
  await page.getByRole('button', { name: '🔄 Aggiorna' }).click()
  await expect(page.getByText(/il PC è acceso, con Jellyfin aperto/)).toBeVisible()
})

test('salvato in Ciak, un MKV del server di casa si guarda anche col PC spento', async ({ page }) => {
  await mockSupabase(page)
  const richieste = await mockJellyfin(page)
  await collega(page)
  await page.getByRole('button', { name: /The Secret of Kells \(2009\)/ }).click()

  // Il browser non legge l'MKV: Jellyfin lo manda già convertito in MP4,
  // nella lingua che si sente, coi sottotitoli che conosce.
  await expect(page.getByText(/Jellyfin lo converte in MP4 mentre lo scarica/)).toBeVisible()
  await expect(page.getByText(/Italiano · dalla cartella/)).toBeVisible()
  await page.getByRole('button', { name: /Salva in Ciak/ }).click()
  await expect(page.getByText(/Salvato in Ciak.*col server di casa spento/)).toBeVisible()
  expect(richieste.mp4).toHaveLength(1)
  expect(richieste.mp4[0].pathname).toBe(`/Videos/${MKV}/stream.mp4`)
  expect(richieste.mp4[0].searchParams.get('AudioStreamIndex')).toBe('2')
  // Finito lo scaricamento, la conversione si ferma.
  await expect.poll(() => richieste.fermate.some((u) => u.searchParams.get('playSessionId') === richieste.mp4[0].searchParams.get('PlaySessionId'))).toBe(true)

  // PC spento: il video parte dalla copia, coi suoi sottotitoli, e il server
  // non si chiama nemmeno.
  await page.unroute(`${SERVER}/**`)
  const chiamate: string[] = []
  await page.route(`${SERVER}/**`, (route) => {
    chiamate.push(route.request().url())
    return route.abort('connectionrefused')
  })
  await page.goto(`/streaming/jf-${MKV}`)
  await expect(page.getByText(/Salvato in Ciak/)).toBeVisible()
  await expect(page.locator('video')).toHaveAttribute('src', /^blob:/)
  await expect(page.getByRole('combobox', { name: 'Mostra' }).locator('option')).toHaveText(['Nessun sottotitolo', 'Italiano'])
  await expect(page.getByText(/Il server di casa non risponde/)).toHaveCount(0)
  expect(chiamate.filter((u) => u.includes(MKV))).toEqual([])
})

test('«Aggiorna» fa cercare a Jellyfin i file nuovi, poi rilegge l’elenco', async ({ page }) => {
  // Una serie appena scaricata sul NAS non compariva finché non si apriva
  // Jellyfin per scansionare le librerie a mano.
  await mockSupabase(page)
  const richieste = await mockJellyfin(page)
  await collega(page)
  await expect(page.getByRole('button', { name: /Song of the Sea \(2014\)/ })).toBeVisible()
  // Aprendo la pagina si legge e basta: niente scansione a ogni visita.
  expect(richieste.scansioni).toBe(0)
  const elenchiPrima = richieste.elenchi

  await page.getByRole('button', { name: '🔄 Aggiorna' }).click()
  await expect.poll(() => richieste.scansioni).toBe(1)
  await expect.poll(() => richieste.elenchi).toBeGreaterThan(elenchiPrima)
  await expect(page.getByRole('button', { name: /Song of the Sea \(2014\)/ })).toBeVisible()
})

test('un video del server di casa senza sottotitoli li cerca online, e li tiene in Ciak', async ({ page }) => {
  // Samurai Jack (un AVI senza .srt accanto): Jellyfin non ne conosce, e
  // prima il lettore diceva solo «nessun sottotitolo sul server di casa».
  await mockSupabase(page)
  await mockJellyfin(page)
  const SRT = '1\n00:00:01,000 --> 00:00:04,000\nTanto tempo fa\n'
  const richieste: Record<string, unknown>[] = []
  await page.route('**/api/sottotitoli', (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>
    richieste.push(body)
    if (body.azione === 'cerca') return route.fulfill({ json: { candidati: [{ fileId: 9, lingua: 'it', nome: 'jack.it.srt', download: 1, hash: false }] } })
    return route.fulfill({ json: { testo: SRT, rimasti: 9 } })
  })
  await collega(page)
  // Collegato davvero (l'elenco del server è arrivato) prima di andare al
  // video: andandoci subito, a volte il collegamento non era ancora salvato e
  // il lettore diceva «Il server di casa non è collegato».
  await expect(page.getByRole('button', { name: /Song of the Sea \(2014\)/ })).toBeVisible()
  await page.goto(`/streaming/jf-${JACK}`)

  await expect(page.getByText(/Italiano · da OpenSubtitles/)).toBeVisible()
  // Un AVI in MPEG-4 nessun browser lo legge: il bollino dice che è convertito.
  await expect(page.getByRole('button', { name: /^Come arriva il video: convertito/ })).toHaveAttribute('title', /MPEG-4.*nessun browser legge/)
  await expect(page.getByRole('combobox', { name: 'Mostra' }).locator('option')).toHaveText(['Nessun sottotitolo', 'Italiano'])
  // Cercato per nome della serie, stagione ed episodio, presi dal percorso sul NAS.
  const cerca = richieste.find((r) => r.azione === 'cerca')!
  expect(JSON.stringify(cerca)).toMatch(/Samurai Jack/)
  // E con l'impronta del file, letta dal server a pezzi: trova i sottotitoli
  // sincronizzati proprio su quel file.
  expect(cerca.hash).toMatch(/^[0-9a-f]{16}$/)

  // Trovato una volta, la volta dopo è già in Ciak: non si riscarica (ogni
  // download consuma il tetto giornaliero di OpenSubtitles).
  await page.reload()
  await expect(page.getByText(/Italiano · da OpenSubtitles, salvato in Ciak/)).toBeVisible()
  expect(richieste.filter((r) => r.azione === 'scarica')).toHaveLength(1)
})

test('i sottotitoli del server si chiedono uno per lingua, ognuno si vede appena arriva, e si parte dall’inglese', async ({ page }) => {
  // Interstellar IMAX: una dozzina di tracce dentro l'MKV, ognuna estratta
  // leggendo il file intero. Chiederle tutte e aspettarle insieme teneva il
  // lettore su «Cerco i sottotitoli…» per mezz'ora.
  await mockSupabase(page)
  const richieste = await mockJellyfin(page)
  await collega(page)
  await page.getByRole('button', { name: /The Secret of Kells \(2009\)/ }).click()

  // L'italiano (accanto al file) c'è subito, anche se l'inglese non arriva.
  await expect(page.getByText(/Italiano · dalla cartella/)).toBeVisible()
  const mostra = page.getByRole('combobox', { name: 'Mostra' })
  await expect(mostra.locator('option')).toHaveText(['Nessun sottotitolo', 'Italiano'])
  // Solo italiano e inglese: francese e spagnolo non si fanno estrarre.
  expect([...new Set(richieste.sottotitoli)].sort()).toEqual(['0', '4'])

  // Si guarda con l'inglese: finché non c'è, niente battute in italiano…
  const cc = page.getByRole('button', { name: /^Sottotitoli: / })
  await expect(cc).toHaveText('CC off')
  // …e quando Jellyfin l'ha estratto compare da solo, senza toccare il CC.
  await expect.poll(() => richieste.estrazioni.length).toBeGreaterThan(0)
  for (const r of richieste.estrazioni) {
    await r.fulfill({ body: VTT.replace('C’era una volta', 'Once upon a time'), contentType: 'text/vtt', headers: { 'Access-Control-Allow-Origin': '*' } })
  }
  await expect(mostra.locator('option')).toHaveText(['Nessun sottotitolo', 'Italiano', 'Inglese'])
  await expect(cc).toHaveText('CC EN')
  // L'italiano resta a un tocco.
  await mostra.selectOption({ label: 'Italiano' })
  await expect(cc).toHaveText('CC IT')
})

test('tre sottotitoli inglesi senza nome: si parte da quello completo, non dai soli cartelli', async ({ page }) => {
  // Chernobyl: tre «eng» senza titolo dentro l'MP4, e il primo erano i
  // cartelli in russo. Sullo schermo, quasi niente.
  await mockSupabase(page)
  await mockJellyfin(page)
  const cors = { 'Access-Control-Allow-Origin': '*' }
  const sottotitolo = (Index: number) => ({ Index, Type: 'Subtitle', Codec: 'mov_text', Language: 'eng', IsTextSubtitleStream: true })
  await page.route(`${SERVER}/Users/utente1/Items/${MKV}`, (route) =>
    route.fulfill({
      json: {
        Id: MKV,
        MediaSources: [
          {
            Id: MKV,
            Path: 'E:\\Ciak\\FILM\\The Secret of Kells (2009)\\The.Secret.of.Kells.2009.mkv',
            Container: 'mkv',
            MediaStreams: [{ Index: 0, Type: 'Video', Codec: 'h264', BitDepth: 8 }, { Index: 1, Type: 'Audio', Codec: 'aac', Language: 'eng' }, sottotitolo(2), sottotitolo(4), sottotitolo(5)],
          },
        ],
      },
      headers: cors,
    }),
  )
  const vtt = (righe: string[]) => `WEBVTT\n\n${righe.map((r, i) => `00:00:${String(i % 60).padStart(2, '0')}.000 --> 00:00:${String(i % 60).padStart(2, '0')}.900\n${r}\n`).join('\n')}`
  const testi: Record<string, string> = {
    '2': vtt(['PRIPYAT', 'KIEV']),
    '4': vtt(Array.from({ length: 60 }, (_, i) => (i % 4 === 0 ? '[sirene]' : `Line ${i}`))),
    '5': vtt(Array.from({ length: 50 }, (_, i) => `Line ${i}`)),
  }
  await page.route(`${SERVER}/Videos/${MKV}/${MKV}/Subtitles/**`, (route) => {
    const indice = /\/Subtitles\/(\d+)\//.exec(new URL(route.request().url()).pathname)![1]
    return route.fulfill({ body: testi[indice], contentType: 'text/vtt', headers: cors })
  })
  await collega(page)
  await page.getByRole('button', { name: /The Secret of Kells \(2009\)/ }).click()

  const mostra = page.getByRole('combobox', { name: 'Mostra' })
  await expect(mostra.locator('option')).toHaveText(['Nessun sottotitolo', 'Inglese', 'Inglese · per non udenti', 'Inglese · solo cartelli'])
  await expect(page.getByRole('button', { name: /^Sottotitoli: / })).toHaveText('CC EN')
  await expect(mostra.locator('option:checked')).toHaveText('Inglese')

  // Fuori sincrono: come in VLC, H li ritarda e G li anticipa, di un quarto
  // di secondo; la scelta resta per questo video, anche ricaricando.
  await expect(page.getByText('in sincrono')).toBeVisible()
  await page.keyboard.press('h')
  await page.keyboard.press('h')
  await expect(page.getByText('dopo di 0,50 s')).toBeVisible()
  await page.keyboard.press('g')
  await expect(page.getByText('dopo di 0,25 s')).toBeVisible()
  await page.reload()
  await expect(page.getByText('dopo di 0,25 s')).toBeVisible()
  await page.getByRole('button', { name: 'Rimetti in sincrono' }).click()
  await expect(page.getByText('in sincrono')).toBeVisible()
  // Trenta secondi coi pulsanti erano centoventi clic: lo spostamento si scrive.
  await page.getByRole('button', { name: /^Spostamento dei sottotitoli: .*Scrivilo$/ }).click()
  await page.getByRole('textbox', { name: /Spostamento dei sottotitoli in secondi/ }).fill('-30')
  await page.keyboard.press('Enter')
  await expect(page.getByText('prima di 30,00 s')).toBeVisible()
  // Resta per questo video, anche ricaricando.
  await page.reload()
  await expect(page.getByText('prima di 30,00 s')).toBeVisible()
})

test('con la rete che non tiene il passo passa da solo alla qualità ridotta, e si torna alla piena', async ({ page }) => {
  // Il tablet lontano dal router: l'episodio diretto si fermava a caricare
  // ogni tanto. Dopo tre attese in poco tempo il lettore chiede a Jellyfin
  // una versione più leggera, e lo dice.
  await mockSupabase(page)
  const richieste = await mockJellyfin(page)
  await collega(page)
  await page.getByRole('button', { name: /Song of the Sea \(2014\)/ }).click()
  const video = page.locator('video')
  await expect(video).toHaveAttribute('src', /stream\?static=true/)

  // Il finto Jellyfin non manda il file: le attese si simulano sul <video>.
  await video.evaluate((v: HTMLVideoElement) => {
    Object.defineProperty(v, 'paused', { configurable: true, get: () => false })
    v.dispatchEvent(new Event('playing'))
    for (let i = 0; i < 3; i++) {
      v.dispatchEvent(new Event('waiting'))
      v.dispatchEvent(new Event('playing'))
    }
  })

  await expect.poll(() => richieste.hls.length).toBeGreaterThan(0)
  const ridotta = richieste.hls[0]
  expect(ridotta.searchParams.get('MaxWidth')).toBe('1280')
  expect(Number(ridotta.searchParams.get('VideoBitrate'))).toBeLessThanOrEqual(3_000_000)
  await expect(page.getByRole('status').filter({ hasText: /qualità ridotta/ })).toBeVisible()

  // A richiesta si torna al file così com'è, e la conversione si ferma.
  await page.getByRole('button', { name: 'Torna alla qualità piena' }).click()
  await expect(video).toHaveAttribute('src', /stream\?static=true/)
  await expect.poll(() => richieste.fermate.length).toBeGreaterThan(0)
  await expect(page.getByRole('status').filter({ hasText: /qualità ridotta/ })).toHaveCount(0)
})

test('cerca nei dialoghi: i sottotitoli accanto ai file del server di casa si leggono in una volta', async ({ page }) => {
  await mockSupabase(page)
  await mockJellyfin(page)
  // Song of the Sea ha un .srt italiano accanto; Kells solo sottotitoli dentro
  // il file, che non si chiedono (Jellyfin dovrebbe leggere il film intero).
  await page.route(`${SERVER}/Items?*`, (route) => {
    if (!route.request().url().includes('MediaStreams')) return route.fallback()
    return route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: {
        Items: [
          { Id: FILM, Type: 'Movie', Name: 'Song of the Sea', MediaStreams: [{ Index: 0, Type: 'Subtitle', Codec: 'subrip', Language: 'ita', IsExternal: true, IsTextSubtitleStream: true }] },
          { Id: MKV, Type: 'Movie', Name: 'The Secret of Kells', MediaStreams: [{ Index: 3, Type: 'Subtitle', Codec: 'subrip', Language: 'ita', IsTextSubtitleStream: true }] },
        ],
      },
    })
  })
  const chiesti: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/Subtitles/')) chiesti.push(new URL(r.url()).pathname)
  })
  await collega(page)
  await expect(page.getByRole('button', { name: /Song of the Sea \(2014\)/ })).toBeVisible()

  await page.goto('/streaming/dialoghi')
  await page.getByRole('button', { name: '🏠 Leggi i sottotitoli del server di casa' }).click()
  await expect(page.getByText('Letti i sottotitoli di 1 video.')).toBeVisible()
  expect(chiesti).toEqual([`/Videos/${FILM}/${FILM}/Subtitles/0/0/Stream.vtt`])
  await page.getByRole('searchbox', { name: 'Una battuta da cercare' }).fill('una volta')
  await page.getByRole('button', { name: /Song of the Sea, a 0:01: C’era una volta/ }).click()
  await expect(page).toHaveURL(new RegExp(`/streaming/jf-${FILM}$`))
})

test('scaffale campione carica solo la copertina HD scelta e torna dal Blu-ray in diagnostica', async ({ page }) => {
  test.setTimeout(90000)
  const voce = { ...riconosciuto(FILM, 110416, 'Song of the Sea'), poster_path: '/mare.jpg', posizione: 420 }
  const db = await mockSupabase(page, { user_streaming: [voce] })
  await mockJellyfin(page)
  await collega(page)
  await expect(page.getByText('Titolo 110416')).toBeVisible()
  await page.getByRole('link', { name: /Corsia 1997/ }).first().click()
  let richieste = 0
  await page.route('**/w500/mare.jpg', (route) => {
    richieste++
    return route.fulfill({ path: 'public/corsia-vhs.webp', headers: { 'Access-Control-Allow-Origin': '*' } })
  })
  await page.getByRole('button', { name: 'Scaffale campione' }).click()
  const elenco = page.getByRole('combobox', { name: 'Scegli un titolo' })
  await expect(elenco).toBeVisible({ timeout: 25000 })
  const prima = db.writes.length
  expect(richieste).toBe(0)
  await elenco.selectOption('0')
  await expect.poll(() => richieste).toBe(1)
  await page.getByRole('checkbox', { name: /senza salvare/ }).check()
  await page.getByRole('button', { name: 'Inserisci Blu-ray' }).click()
  await expect(page).toHaveURL(new RegExp('/streaming/jf-' + FILM + '[?]prova=1$'), { timeout: 30000 })
  await page.getByRole('link', { name: /Torna alla corsia/ }).click()
  await expect(elenco).toBeVisible({ timeout: 25000 })
  expect(db.writes.slice(prima).filter(w => ['user_streaming', 'user_diary', 'user_titles'].includes(w.table))).toEqual([])
})

test('nella corsia percorribile si cerca un episodio e si torna dal lettore al risultato', async ({page})=>{
  test.setTimeout(90000)
  const episodio={...riconosciuto(MKV,1396,'Breaking Bad'), media_type:'tv', stagione:5, episodio:9}
  await mockSupabase(page,{user_streaming:[episodio,{...episodio,drive_file_id:'jf-'+PILOTA,stagione:1,episodio:1},riconosciuto(FILM,110416,'Song of the Sea')]})
  await mockJellyfin(page, false, true)
  await collega(page)
  await page.getByRole('link',{name:/Corsia 1997/}).first().click()
  const cerca=page.getByRole('searchbox',{name:'Cerca in tutte le corsie'})
  await cerca.fill('S05E09')
  await cerca.press('Enter')
  const lista=page.getByRole('combobox',{name:'Scegli un titolo'})
  await expect(lista).toContainText('S5E9',{timeout:25000})
  await expect(lista.locator('option')).toHaveCount(2)
  await page.locator('canvas').first().click()
  const stagione = page.getByRole('combobox', { name: 'Stagione' })
  await expect(stagione).toHaveValue('Stagione 5')
  await page.getByRole('button', { name: 'Estrai stagione 5' }).click()
  await stagione.selectOption('Stagione 1')
  await expect(page.getByRole('button', { name: 'Estrai stagione 1' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Inserisci DVD' })).toBeVisible()
  await stagione.selectOption('Stagione 5')
  await expect(page.getByRole('combobox', { name: 'Episodio' })).toContainText('S5E9')
  await page.getByRole('checkbox',{name:/senza salvare/}).check()
  await page.getByRole('button',{name:'Inserisci Blu-ray'}).click()
  await expect(page).toHaveURL(new RegExp('/streaming/jf-'+MKV+'[?]prova=1$'),{timeout:30000})
  await page.getByRole('link',{name:/Torna alla corsia/}).click()
  await expect(cerca).toHaveValue('S05E09')
  await expect(lista).toContainText('S5E9',{timeout:25000})
  await page.getByRole('button',{name:'Azzera'}).click()
  await expect(lista.locator('option')).toHaveCount(3,{timeout:25000})
})

test('Corsia 1997 apre il file Jellyfin dopo il videoregistratore e torna alla corsia', async ({page})=>{
  test.setTimeout(90000)
  await mockSupabase(page,{user_streaming:[{user_id:E2E_USER.id,drive_file_id:'jf-'+FILM,media_type:'movie',tmdb_id:110416,titolo:'Song of the Sea',abbinato_a_mano:true,poster_path:null}]})
  await mockJellyfin(page)
  await collega(page)
  await expect(page.getByRole('button',{name:/Song of the Sea/}).first()).toBeVisible()
  await page.getByRole('link',{name:/Corsia 1997/}).first().click()
  const elenco=page.getByRole('combobox',{name:'Scegli un titolo'})
  await expect(elenco).toBeVisible({timeout:20000})
  await expect(page.getByRole('button',{name:'Avanti'})).toBeVisible({timeout:15000})
  await elenco.selectOption('0')
  await expect(page.getByRole('combobox',{name:'Formato'})).toHaveValue('Blu-ray')
  await page.getByRole('combobox',{name:'Formato'}).selectOption('VHS')
  await page.getByRole('button',{name:'Inserisci VHS'}).click()
  await expect(page).toHaveURL(new RegExp('/streaming/jf-'+FILM+'$'),{timeout:25000})
  await expect(page.locator('video')).toHaveAttribute('src',new RegExp('/Videos/'+FILM+'/stream'))
  await page.getByRole('link',{name:/Torna alla corsia/}).click()
  await expect(elenco).toBeVisible({timeout:20000})
})

test('Corsia 1997 apre la copia mentre Jellyfin e archivio sono in attesa, senza perdere la VHS al rientro dei dati', async ({ page }) => {
  test.setTimeout(90000)
  await mockSupabase(page, { user_streaming: [riconosciuto(FILM, 110416, 'Song of the Sea'), riconosciuto(MKV, 26963, 'The Secret of Kells')] })
  await mockJellyfin(page)
  await collega(page)
  await expect(page.getByText('Titolo 110416')).toBeVisible()
  // Il titolo è visibile prima che le scritture di elenco e archivio siano concluse.
  // Non cambiare pagina finché entrambe le copie non contengono il film.
  await expect.poll(() => page.evaluate((id) => new Promise<boolean>((resolve, reject) => {
    const apertura = indexedDB.open('ciak-copie')
    apertura.onerror = () => reject(apertura.error)
    apertura.onsuccess = () => {
      const db = apertura.result
      const copie = db.transaction('copie').objectStore('copie').getAll()
      copie.onerror = () => reject(copie.error)
      copie.onsuccess = () => {
        const righe = copie.result.flatMap(c => c.dati)
        resolve(righe.some(r => r.id === id) && righe.some(r => r.drive_file_id === id && r.tmdb_id))
      }
      db.close()
    }
  }), 'jf-' + FILM)).toBe(true)
  let sblocca!: () => void
  const attesa = new Promise<void>((resolve) => { sblocca = resolve })
  for (const url of ['**/rest/v1/user_streaming**', `${SERVER}/Items**`]) {
    await page.route(url, async (route) => {
      await attesa
      await route.fallback()
    })
  }
  try {
    await page.goto('/streaming/corsia')
    await expect(page.getByText('Copia salvata', { exact: true })).toBeVisible({ timeout: 25000 })
    const film = page.getByRole('combobox', { name: 'Scegli un titolo' })
    await film.selectOption('0', { timeout: 25000 })
    await expect(page.getByRole('dialog')).toBeVisible()
  } finally {
    sblocca()
  }
  await expect(page.getByText('Copia salvata', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Rimetti sullo scaffale' }).click()
  await expect(page.getByRole('button', { name: 'Avanti' })).toBeVisible()
})

test('diagnostica VHS parte da zero e non scrive progressi o diario anche dopo ricarica e uscita', async ({ page }) => {
  test.setTimeout(90000)
  const voce = { ...riconosciuto(FILM, 110416, 'Song of the Sea'), posizione: 420, durata: 5400, secondi_visti: 420 }
  const db = await mockSupabase(page, { user_streaming: [voce] })
  await mockJellyfin(page)
  await collega(page)
  await expect(page.getByText('Titolo 110416')).toBeVisible()
  const chiave = 'ciak:posizione:jf-' + FILM
  const originale = JSON.stringify({ posizione: 420, quando: Date.now() })
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [chiave, originale])
  await page.getByRole('link', { name: /Corsia 1997/ }).first().click()
  const lista = page.getByRole('combobox', { name: 'Scegli un titolo' })
  await lista.selectOption('0', { timeout: 25000 })
  const prova = page.getByRole('checkbox', { name: /senza salvare i progressi/ })
  await expect(prova).not.toBeChecked()
  await prova.check()
  const prima = db.writes.length
  await page.getByRole('button', { name: 'Prova subito' }).click()
  const avviso = page.getByText(/Diagnostica · Progressi e diario disattivati/)
  await expect(avviso).toBeVisible()
  const pannello = page.getByRole('region', { name: 'Prestazioni video' })
  await expect(pannello).toBeVisible()
  await expect(pannello).toContainText('Fotogrammi scartati')
  await expect(pannello).toContainText('Buffer')
  await page.reload()
  await expect(pannello).toBeVisible()
  await expect(avviso).toBeVisible()
  const video = page.locator('video')
  await expect(video).toHaveAttribute('src', /stream\?static=true/)
  expect(await video.evaluate((v: HTMLVideoElement) => {
    let tempo = 0
    Object.defineProperties(v, {
      duration: { value: 5400 }, paused: { value: false },
      currentTime: { get: () => tempo, set: (t: number) => { tempo = t } },
    })
    v.dispatchEvent(new Event('loadedmetadata'))
    const iniziale = tempo
    for (tempo = 0; tempo <= 5400; tempo++) v.dispatchEvent(new Event('timeupdate'))
    v.dispatchEvent(new Event('pause'))
    v.dispatchEvent(new Event('ended'))
    window.dispatchEvent(new Event('pagehide'))
    return iniziale
  })).toBe(0)
  await page.getByRole('link', { name: /Torna alla corsia/ }).click()
  await lista.selectOption('0', { timeout: 25000 })
  await expect(prova).not.toBeChecked()
  expect(await page.evaluate(k => localStorage.getItem(k), chiave)).toBe(originale)
  expect(db.writes.slice(prima).filter(w => ['user_streaming', 'user_diary', 'user_titles'].includes(w.table))).toEqual([])
})

test('la prima persona resta attiva quando il catalogo raggruppa i film in una saga', async ({ page }) => {
  test.setTimeout(90000)
  await page.setViewportSize({ width: 640, height: 420 })
  await mockSupabase(page, { user_streaming: [
    riconosciuto(FILM, 110416, 'Song of the Sea'),
    riconosciuto(MKV, 26963, 'The Secret of Kells'),
  ] })
  await mockJellyfin(page)
  await page.addInitScript((url) => {
    localStorage.setItem('ciak:jellyfin', JSON.stringify({ url, userId: 'utente1', utente: 'Ciak', token: 'test' }))
  }, SERVER)
  let sblocca!: () => void
  const attesa = new Promise<void>((resolve) => { sblocca = resolve })
  await page.route('**/api/tmdb*', async (route) => {
    const path = new URL(route.request().url()).searchParams.get('path')
    if (path !== '/movie/110416' && path !== '/movie/26963') return route.fallback()
    await attesa
    await route.fulfill({ json: { belongs_to_collection: { id: 41, name: 'Raccolta di prova' } } })
  })
  const lista = page.locator('select[aria-label="Scegli un titolo"]')
  const tela = page.locator('canvas[aria-label="Corsia del videonoleggio"]')
  const catturato = () => tela.evaluate((el) => document.pointerLockElement === el)
  try {
    await page.goto('/streaming/corsia')
    await expect(lista.locator('option')).toHaveCount(3, { timeout: 35000 })
    await page.getByRole('button', { name: 'Prima persona' }).click()
    await expect.poll(catturato, { timeout: 20000 }).toBe(true)
    // Anche un rilascio temporaneo durante il ridisegno farebbe perdere la mira.
    await tela.evaluate((el) => {
      document.addEventListener('pointerlockchange', () => {
        if (document.pointerLockElement !== el) el.setAttribute('data-rilascio', 'si')
      })
    })
  } finally {
    sblocca()
  }
  await expect(lista).toContainText('Raccolta di prova', { timeout: 35000 })
  await expect(lista.locator('option')).toHaveCount(2)
  // Con WebGL su CPU la pagina può restare occupata durante la prima renderizzazione.
  await expect(page.getByText(/Mouse per guardare/)).toBeVisible({ timeout: 30000 })
  expect(await catturato()).toBe(true)
  expect(await tela.getAttribute('data-rilascio')).toBeNull()
  await page.keyboard.press('Escape')
  await expect.poll(() => page.evaluate(() => document.pointerLockElement === null), { timeout: 20000 }).toBe(true)
  await expect(page.getByRole('searchbox', { name: 'Cerca in tutte le corsie' })).toBeVisible()
})

test('Negozio 1997 apre la stagione in diagnostica e torna al negozio', async ({ page }) => {
  test.setTimeout(120000)
  await page.setViewportSize({ width: 800, height: 540 })
  const episodio = { ...riconosciuto(MKV, 1396, 'Breaking Bad'), media_type: 'tv', stagione: 5, episodio: 9 }
  await mockSupabase(page, { user_streaming: [episodio] })
  await mockJellyfin(page, false, true)
  // Entriamo con la sessione simulata già disponibile. Una navigazione immediata
  // dopo il clic sul login può interrompere la risposta e aprire la demo.
  await page.addInitScript((url) => {
    localStorage.setItem('ciak:jellyfin', JSON.stringify({ url, userId: 'utente1', utente: 'Ciak', token: 'test' }))
  }, SERVER)
  await page.goto('/streaming/corsia?negozio=1997')
  const cerca = page.getByRole('searchbox', { name: 'Cerca in tutte le corsie' })
  await cerca.fill('S05E09')
  await cerca.press('Enter')
  const elenco = page.getByLabel('Scegli un titolo')
  await expect(elenco).toContainText('S5E9', { timeout: 35000 })
  await elenco.selectOption('0')
  await page.getByRole('checkbox', { name: /senza salvare/ }).check()
  await page.getByRole('button', { name: 'Inserisci Blu-ray' }).click()
  await expect(page).toHaveURL(new RegExp('/streaming/jf-' + MKV + '[?]prova=1$'), { timeout: 35000 })
  await expect(page.locator('video')).toHaveAttribute('src', /^blob:/, { timeout: 30000 })
  // Il browser blocca l'autoplay quando il flusso ha solo i metadati.
  await page.locator('video').evaluate((v: HTMLVideoElement) => {
    Object.defineProperties(v, {
      readyState: { value: 1 },
      paused: { value: true },
      error: { value: null },
      play: { value: async () => { throw new DOMException('Gesto necessario', 'NotAllowedError') } },
    })
    v.dispatchEvent(new Event('loadedmetadata'))
  })
  await expect(page.getByRole('button', { name: 'Avvia film', exact: true })).toBeVisible({ timeout: 15000 })
  await page.getByRole('link', { name: /Torna alla corsia/ }).click()
  await expect(cerca).toHaveValue('S05E09')
  await expect(page.getByLabel('Vai al reparto')).toContainText('Serie TV', { timeout: 35000 })
})
