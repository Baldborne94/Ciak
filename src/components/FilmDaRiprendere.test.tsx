import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import FilmDaRiprendere from './FilmDaRiprendere'
import type { VoceStreaming } from '../lib/streaming'

const voce = (over: Partial<VoceStreaming> = {}): VoceStreaming => ({
  drive_file_id: 'loc-alien',
  nome_file: 'Alien.mkv',
  tmdb_id: 348,
  media_type: 'movie',
  titolo: 'Alien',
  poster_path: '/alien.jpg',
  stagione: null,
  episodio: null,
  abbinato_a_mano: false,
  posizione: 3000,
  durata: 6000,
  secondi_visti: 3000,
  visto_il: null,
  ...over,
})

describe('FilmDaRiprendere', () => {
  it('un film porta alla sua scheda, e il pulsante lo riprende', () => {
    render(<MemoryRouter><FilmDaRiprendere film={{ voce: voce(), progresso: 0.5 }} onTogli={vi.fn()} /></MemoryRouter>)
    expect(screen.getByText('Film · lasciato a metà')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Alien/ })).toHaveAttribute('href', '/title/movie/348')
  })

  it('un video di YouTube non ha scheda: col suo titolo e la sua copertina, porta al lettore', () => {
    const tubo = voce({ drive_file_id: 'jf-tubo', tmdb_id: null, media_type: null, titolo: null, poster_path: null, nome_file: 'Outlast 2 Full Game [pnvFiYTsaYk].mkv' })
    render(
      <MemoryRouter>
        <FilmDaRiprendere film={{ voce: tubo, progresso: 0.3, youtube: true }} onTogli={vi.fn()} youtube={{ titolo: 'Outlast 2 Full Game', copertina: 'https://casa/img.jpg' }} />
      </MemoryRouter>,
    )
    expect(screen.getByText('YouTube · lasciato a metà')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Outlast 2 Full Game' })).toHaveAttribute('src', 'https://casa/img.jpg')
    for (const link of screen.getAllByRole('link')) expect(link).toHaveAttribute('href', '/streaming/jf-tubo')
  })
})
