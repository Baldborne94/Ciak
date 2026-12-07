import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import SeasonsSection from './SeasonsSection'

const getSeason = vi.fn()
const listWatchedEpisodes = vi.fn()
vi.mock('../lib/tmdb', () => ({ getSeason: (...a: unknown[]) => getSeason(...a) }))
// Lo stesso utente a ogni render, come nell'app: uno nuovo ogni volta
// rileggerebbe gli episodi visti a ogni clic.
const auth = { user: { id: 'u1' } }
vi.mock('../lib/auth', () => ({ useAuth: () => auth }))
vi.mock('../lib/toastCtx', () => ({ useToast: () => ({ showToast: vi.fn() }) }))
vi.mock('../lib/logFailure', () => ({ logFailure: () => () => {} }))
vi.mock('../lib/episodes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/episodes')>()),
  listWatchedEpisodes: (...a: unknown[]) => listWatchedEpisodes(...a),
  markEpisode: () => Promise.resolve(),
  syncSeriesStatus: () => Promise.resolve(),
}))

const ep = (n: number) => ({
  id: n,
  episodeNumber: n,
  name: `Episodio ${n}`,
  overview: `Trama segreta ${n}`,
  airDate: null,
  runtime: null,
  voteAverage: 0,
  stillPath: `/still${n}.jpg`,
})

const stagione = (n: number, nome = `Stagione ${n}`) => ({ id: 100 + n, seasonNumber: n, name: nome, episodeCount: 3, posterPath: null, airDate: null, overview: '' })
const UNA = [stagione(1)]
// Come TMDB le manda: gli speciali (stagione 0) per primi.
const TRE = [stagione(0, 'Specials'), stagione(1), stagione(2, 'Libro secondo')]

function monta(
  videoteca?: Parameters<typeof SeasonsSection>[0]['videoteca'],
  { stagioni = UNA, indirizzo = '/title/tv/126308' }: { stagioni?: typeof UNA; indirizzo?: string } = {},
) {
  return render(
    <MemoryRouter initialEntries={[indirizzo]}>
      <SeasonsSection
        videoteca={videoteca}
        tvId={126308}
        seasons={stagioni}
        series={{ tmdbId: 126308, title: 'Shōgun', posterPath: null, genreIds: [] }}
      />
    </MemoryRouter>,
  )
}

// La riga dell'episodio col titolo dato: le righe sono voci di un elenco.
const riga = (titolo: string) => screen.getAllByRole('listitem').find((li) => within(li).queryByRole('heading', { name: titolo })) as HTMLElement

beforeEach(() => {
  localStorage.clear()
  getSeason.mockReset().mockResolvedValue([ep(1), ep(2), ep(3)])
  // Visto solo il primo.
  listWatchedEpisodes.mockReset().mockResolvedValue(new Set(['1-1']))
})

describe('SeasonsSection senza spoiler', () => {
  it('di partenza nasconde la trama degli episodi non visti, non quella dei visti', async () => {
    monta()
    expect(await screen.findByText('Trama segreta 1')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: "Mostra la trama dell'episodio 2" })).toBeInTheDocument()
    expect(screen.queryByText('Trama segreta 2')).not.toBeInTheDocument()
    expect(screen.queryByText('Trama segreta 3')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '🙈 Senza spoiler' })).toHaveAttribute('aria-pressed', 'true')
    // Il fotogramma sfocato non si descrive; quello dell'episodio visto sì.
    expect(screen.getByRole('img', { name: 'Episodio 1' })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Episodio 2' })).not.toBeInTheDocument()
  })

  it('«Mostra la trama» scopre un episodio solo', async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: "Mostra la trama dell'episodio 2" }))
    expect(screen.getByText('Trama segreta 2')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Episodio 2' })).toBeInTheDocument()
    expect(screen.queryByText('Trama segreta 3')).not.toBeInTheDocument()
  })

  it('spento, mostra tutto, e se lo ricorda', async () => {
    const { unmount } = monta()
    await screen.findByRole('button', { name: "Mostra la trama dell'episodio 2" })
    await userEvent.click(screen.getByRole('button', { name: '🙈 Senza spoiler' }))
    expect(screen.getByText('Trama segreta 2')).toBeInTheDocument()
    expect(screen.getByText('Trama segreta 3')).toBeInTheDocument()
    expect(localStorage.getItem('ciak:senza-spoiler')).toBe('false')
    unmount()

    monta()
    expect(await screen.findByText('Trama segreta 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '🙈 Senza spoiler' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('segnato come visto, l’episodio torna in chiaro', async () => {
    monta()
    // Aspetta gli episodi visti: prima di loro, anche il primo è «da vedere».
    await screen.findByText('Trama segreta 1')
    const segna = screen.getAllByRole('button', { name: 'Segna come visto' })[0]
    await userEvent.click(segna)
    expect(await screen.findByText('Trama segreta 2')).toBeInTheDocument()
  })
})

// Dal NAS: la finestra della serie nella videoteca era un elenco di nomi di
// file. Ora la serie si apre nella sua scheda, e da lì parte l'episodio.
describe('SeasonsSection e la videoteca', () => {
  it('gli episodi che sono nella videoteca si guardano da qui; gli altri no', async () => {
    const file = { drive_file_id: 'jf-ep2', nome_file: 'Shogun.S01E02.mkv', tmdb_id: 126308, media_type: 'tv', stagione: 1, episodio: 2, titolo: 'Shōgun', poster_path: null, abbinato_a_mano: false, posizione: 0, durata: null, secondi_visti: 0, visto_il: null }
    monta([file as never])
    const guarda = await screen.findByRole('link', { name: "Guarda l'episodio 2" })
    expect(guarda).toHaveAttribute('href', '/streaming/jf-ep2')
    expect(screen.queryByRole('link', { name: "Guarda l'episodio 1" })).toBeNull()
    expect(screen.queryByRole('link', { name: "Guarda l'episodio 3" })).toBeNull()
  })
})

// Come sulle piattaforme: la stagione si sceglie da una tendina accanto al
// titolo «Episodi», non da una fila di pulsanti (ventisette, per South Park).
describe('SeasonsSection, la tendina delle stagioni', () => {
  it('con una stagione sola non c’è niente da scegliere', async () => {
    monta()
    expect(await screen.findByRole('heading', { name: 'Episodio 1' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '📺 Episodi' })).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Stagione' })).toBeNull()
  })

  it('con più stagioni parte dalla prima vera, e sceglierne un’altra ne carica gli episodi', async () => {
    monta(undefined, { stagioni: TRE })
    const tendina = screen.getByRole('combobox', { name: 'Stagione' })
    // Il nome è quello che dà TMDB; gli speciali si chiamano «Speciali».
    expect(within(tendina).getAllByRole('option').map((o) => o.textContent)).toEqual(['Speciali', 'Stagione 1', 'Libro secondo'])
    expect(tendina).toHaveValue('1')
    await screen.findByRole('heading', { name: 'Episodio 1' })
    expect(getSeason).toHaveBeenLastCalledWith(126308, 1)

    getSeason.mockResolvedValue([{ ...ep(1), name: 'Il ritorno' }])
    await userEvent.selectOptions(tendina, 'Libro secondo')
    expect(tendina).toHaveValue('2')
    expect(getSeason).toHaveBeenLastCalledWith(126308, 2)
    expect(await screen.findByRole('heading', { name: 'Il ritorno' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Episodio 2' })).toBeNull()
  })

  it('?season=&episode= apre la stagione chiesta', async () => {
    // jsdom non sa scorrere: basta sapere che lo si è chiesto.
    const scorri = vi.fn()
    Element.prototype.scrollIntoView = scorri
    monta(undefined, { stagioni: TRE, indirizzo: '/title/tv/126308?season=2&episode=3' })
    expect(screen.getByRole('combobox', { name: 'Stagione' })).toHaveValue('2')
    await screen.findByRole('heading', { name: 'Episodio 3' })
    expect(getSeason).toHaveBeenCalledWith(126308, 2)
    expect(getSeason).not.toHaveBeenCalledWith(126308, 1)
    // Arrivati agli episodi, una volta sola.
    expect(scorri).toHaveBeenCalledTimes(1)
  })

  it('una stagione che nell’indirizzo non esiste non rompe niente: si parte dalla prima', async () => {
    monta(undefined, { stagioni: TRE, indirizzo: '/title/tv/126308?season=9&episode=1' })
    expect(screen.getByRole('combobox', { name: 'Stagione' })).toHaveValue('1')
    await screen.findByRole('heading', { name: 'Episodio 1' })
  })
})

describe('SeasonsSection, l’episodio «Prossimo»', () => {
  it('è il primo non visto dopo l’ultimo visto, e solo lui', async () => {
    monta()
    // Visto solo il primo (vedi beforeEach): il prossimo è il secondo.
    expect(await screen.findByText('Prossimo')).toBeInTheDocument()
    expect(within(riga('Episodio 2')).getByText('Prossimo')).toBeInTheDocument()
    expect(within(riga('Episodio 1')).queryByText('Prossimo')).toBeNull()
    expect(within(riga('Episodio 3')).queryByText('Prossimo')).toBeNull()
  })

  it('una serie mai cominciata non ne ha', async () => {
    listWatchedEpisodes.mockResolvedValue(new Set())
    monta()
    await screen.findByRole('heading', { name: 'Episodio 1' })
    expect(screen.queryByText('Prossimo')).toBeNull()
  })

  it('spuntato quello, passa a quello dopo', async () => {
    monta()
    await screen.findByText('Prossimo')
    await userEvent.click(within(riga('Episodio 2')).getByRole('button', { name: 'Segna come visto' }))
    expect(within(riga('Episodio 3')).getByText('Prossimo')).toBeInTheDocument()
    expect(within(riga('Episodio 2')).queryByText('Prossimo')).toBeNull()
  })

  it('se sta in un’altra stagione lo si dice, e un clic ci porta', async () => {
    // Finita la prima stagione: si riprende dalla seconda.
    listWatchedEpisodes.mockResolvedValue(new Set(['1-1', '1-2', '1-3']))
    monta(undefined, { stagioni: TRE })
    const vai = await screen.findByRole('button', { name: 'Prossimo: S2 · E1 →' })
    expect(screen.queryByText('Prossimo')).toBeNull()

    await userEvent.click(vai)
    expect(screen.getByRole('combobox', { name: 'Stagione' })).toHaveValue('2')
    expect(await screen.findByText('Prossimo')).toBeInTheDocument()
    expect(within(riga('Episodio 1')).getByText('Prossimo')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Prossimo: / })).toBeNull()
  })
})
