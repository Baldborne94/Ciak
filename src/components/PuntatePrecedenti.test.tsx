import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PuntatePrecedenti from './PuntatePrecedenti'
import type { VoceStreaming } from '../lib/streaming'

const getSeason = vi.fn()
const aiFetch = vi.fn()
vi.mock('../lib/tmdb', () => ({ getSeason: (...a: unknown[]) => getSeason(...a) }))
vi.mock('../lib/aiClient', () => ({ aiFetch: (...a: unknown[]) => aiFetch(...a) }))
vi.mock('../lib/logFailure', () => ({ logFailure: () => () => {} }))

const voce = (o: Partial<VoceStreaming> = {}): VoceStreaming => ({
  drive_file_id: 'loc-shogun-3',
  nome_file: 'Shogun.S01E03.mp4',
  tmdb_id: 126308,
  media_type: 'tv',
  titolo: 'Shōgun',
  poster_path: null,
  stagione: 1,
  episodio: 3,
  abbinato_a_mano: false,
  posizione: 0,
  durata: null,
  secondi_visti: 0,
  visto_il: null,
  ...o,
})
const ep = (n: number) => ({ id: n, episodeNumber: n, name: `Ep ${n}`, overview: `Trama ${n}`, airDate: null, runtime: null, voteAverage: 0, stillPath: null })

beforeEach(() => {
  localStorage.clear()
  getSeason.mockReset()
  aiFetch.mockReset()
})

describe('PuntatePrecedenti', () => {
  it('chiede il riassunto con le sole trame degli episodi prima, e la seconda volta non lo richiede', async () => {
    getSeason.mockResolvedValue([ep(1), ep(2), ep(3), ep(4)])
    aiFetch.mockResolvedValue({ riassunto: 'Blackthorne approda in Giappone…' })
    const { unmount } = render(<PuntatePrecedenti voce={voce()} />)
    await userEvent.click(screen.getByRole('button', { name: '📺 Nelle puntate precedenti' }))
    const riquadro = await screen.findByRole('region', { name: 'Nelle puntate precedenti' })
    expect(riquadro).toHaveTextContent('Blackthorne approda in Giappone…')
    expect(aiFetch).toHaveBeenCalledWith('/api/riassunto', {
      serie: 'Shōgun',
      stagione: 1,
      episodio: 3,
      episodi: [
        { stagione: 1, episodio: 1, titolo: 'Ep 1', trama: 'Trama 1' },
        { stagione: 1, episodio: 2, titolo: 'Ep 2', trama: 'Trama 2' },
      ],
    })
    unmount()
    render(<PuntatePrecedenti voce={voce()} />)
    await userEvent.click(screen.getByRole('button', { name: '📺 Nelle puntate precedenti' }))
    expect(await screen.findByText('Blackthorne approda in Giappone…')).toBeInTheDocument()
    expect(aiFetch).toHaveBeenCalledTimes(1)
  })

  it('un errore lo dice, col messaggio del server', async () => {
    getSeason.mockResolvedValue([ep(1), ep(2)])
    aiFetch.mockRejectedValue(new Error('Hai raggiunto il limite di 3 usi AI per oggi. Riprova domani.'))
    render(<PuntatePrecedenti voce={voce()} />)
    await userEvent.click(screen.getByRole('button', { name: '📺 Nelle puntate precedenti' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('limite di 3 usi AI')
  })

  it('al primo episodio, per un film o per un video non riconosciuto non c’è', () => {
    for (const v of [voce({ episodio: 1 }), voce({ media_type: 'movie' }), voce({ tmdb_id: null }), null]) {
      const { container, unmount } = render(<PuntatePrecedenti voce={v} />)
      expect(container).toBeEmptyDOMElement()
      unmount()
    }
  })
})
