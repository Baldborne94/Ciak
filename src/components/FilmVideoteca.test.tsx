import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import FilmVideoteca from './FilmVideoteca'

// La riga di un film: ciò che serve per sceglierlo (anno, durata, genere,
// qualità), non i dati del file, che restano nel suggerimento.

const video = { id: 'loc-alien', name: 'Alien.1979.2160p.HDR.mp4', size: 6_000_000, mimeType: 'video/mp4', cartella: null }

describe('FilmVideoteca', () => {
  it('dice anno, durata, genere e qualità; il nome del file sta nel suggerimento', () => {
    render(<FilmVideoteca video={video} voce={undefined} nome="Alien" anno="1979" durata={117} genere="Horror" scaricato={false} onApri={vi.fn()} onScegli={vi.fn()} />)
    const riga = screen.getByRole('button', { name: /Alien/ })
    expect(riga).toHaveTextContent('1979 · 1 h 57 min · Horror')
    expect(riga).toHaveTextContent('4K HDR')
    expect(riga).not.toHaveTextContent('Alien.1979.2160p')
    expect(riga).not.toHaveTextContent('MB')
    expect(riga).toHaveAttribute('title', expect.stringContaining('Alien.1979.2160p.HDR.mp4'))
  })

  it('senza durata né genere non lascia separatori vuoti', () => {
    render(<FilmVideoteca video={{ ...video, name: 'Boh.mp4' }} voce={undefined} nome="Boh" anno={null} scaricato onApri={vi.fn()} onScegli={vi.fn()} />)
    expect(screen.getByRole('button', { name: /Boh/ })).toHaveTextContent(/BohOffline/)
  })

  it('finché i titoli riconosciuti non sono arrivati non dice «non riconosciuto»', () => {
    const { rerender } = render(<FilmVideoteca video={video} voce={undefined} nome="Alien" anno={null} scaricato={false} inAttesa onApri={vi.fn()} onScegli={vi.fn()} />)
    expect(screen.queryByText(/Non riconosciuto/)).not.toBeInTheDocument()
    rerender(<FilmVideoteca video={video} voce={undefined} nome="Alien" anno={null} scaricato={false} onApri={vi.fn()} onScegli={vi.fn()} />)
    expect(screen.getByText(/Non riconosciuto/)).toBeInTheDocument()
  })

  it('un video di YouTube non ha niente da sistemare né un titolo da scegliere, e mostra la sua miniatura', () => {
    render(<FilmVideoteca video={{ ...video, categoria: 'YouTube' }} voce={undefined} nome="Outlast" anno={null} scaricato={false} miniatura="blob:miniatura" onApri={vi.fn()} onScegli={vi.fn()} />)
    expect(screen.queryByText(/Non riconosciuto/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Scegli il titolo' })).not.toBeInTheDocument()
    expect(document.querySelector('img')?.getAttribute('src')).toBe('blob:miniatura')
  })
})
