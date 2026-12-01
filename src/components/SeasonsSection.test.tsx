import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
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

function monta(videoteca?: Parameters<typeof SeasonsSection>[0]['videoteca']) {
  return render(
    <MemoryRouter>
      <SeasonsSection
        videoteca={videoteca}
        tvId={126308}
        seasons={[{ id: 1, seasonNumber: 1, name: 'Stagione 1', episodeCount: 3, posterPath: null, airDate: null, overview: '' }]}
        series={{ tmdbId: 126308, title: 'Shōgun', posterPath: null, genreIds: [] }}
      />
    </MemoryRouter>,
  )
}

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
