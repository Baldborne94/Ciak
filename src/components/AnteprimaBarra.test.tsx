import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import AnteprimaBarra from './AnteprimaBarra'
import type { Trickplay } from '../lib/anteprime'

const trickplay: Trickplay = { larghezza: 320, altezza: 180, colonne: 10, righe: 10, numero: 250, intervalloMs: 10000, base: 'https://casa/T/', query: 'q' }

describe('AnteprimaBarra', () => {
  it('dal mosaico di Jellyfin mostra la miniatura del punto, col minuto', () => {
    render(<AnteprimaBarra sorgente={{ tipo: 'trickplay', trickplay }} secondi={125} x={300} larghezzaBarra={800} visibile />)
    const anteprima = screen.getByRole('img', { name: 'Anteprima a 2:05' })
    expect(anteprima).toHaveTextContent('2:05')
    // Miniatura 12: seconda riga, terza colonna, rimpicciolita da 320 a 176.
    const mosaico = screen.getByTestId('anteprima-mosaico')
    expect(mosaico.style.backgroundImage).toBe('url("https://casa/T/0.jpg?q")')
    expect(mosaico.style.backgroundPosition).toBe('-352px -99px')
    // Centrata sul puntatore.
    expect(anteprima.style.left).toBe(`${300 - 88}px`)
  })

  it('dal disco un video piccolo e muto sullo stesso file; ai bordi non esce dalla barra', () => {
    const { rerender } = render(<AnteprimaBarra sorgente={{ tipo: 'video', src: 'blob:film' }} secondi={10} x={5} larghezzaBarra={800} visibile />)
    const video = screen.getByTestId('anteprima-video') as HTMLVideoElement
    expect(video.getAttribute('src')).toBe('blob:film')
    expect(video.muted).toBe(true)
    expect(screen.getByRole('img', { name: 'Anteprima a 0:10' }).style.left).toBe('0px')
    rerender(<AnteprimaBarra sorgente={{ tipo: 'video', src: 'blob:film' }} secondi={10} x={795} larghezzaBarra={800} visibile />)
    expect(screen.getByRole('img', { name: 'Anteprima a 0:10' }).style.left).toBe(`${800 - 176}px`)
  })

  it('col capitolo ne dice il nome; senza miniature, solo nome e minuto', () => {
    render(<AnteprimaBarra sorgente={null} secondi={620} capitolo="La battaglia" x={300} larghezzaBarra={800} visibile />)
    const anteprima = screen.getByRole('img', { name: 'Anteprima a 10:20, La battaglia' })
    expect(anteprima).toHaveTextContent('La battaglia10:20')
    expect(screen.queryByTestId('anteprima-mosaico')).toBeNull()
    expect(screen.queryByTestId('anteprima-video')).toBeNull()
  })

  it('uscendo dalla barra sparisce, senza smontarsi', () => {
    render(<AnteprimaBarra sorgente={{ tipo: 'video', src: 'blob:film' }} secondi={10} x={5} larghezzaBarra={800} visibile={false} />)
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.getByTestId('anteprima-video')).toBeInTheDocument()
  })
})
