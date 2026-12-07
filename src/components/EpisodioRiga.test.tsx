import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import EpisodioRiga from './EpisodioRiga'
import type { Episode } from '../lib/types'

// La riga di un episodio nella scheda di una serie, come sulle piattaforme:
// fotogramma, titolo, «E1 · 63 min», trama. Ciò che la riga sapeva fare prima
// di cambiare aspetto deve esserci ancora: la spunta, il «▶» della videoteca,
// la trama nascosta senza spoiler.

const EPISODIO: Episode = {
  id: 1,
  episodeNumber: 4,
  name: 'Anjin',
  overview: 'Un pilota inglese naufraga in Giappone.',
  airDate: '2024-02-27',
  runtime: 63,
  voteAverage: 8.14,
  stillPath: '/anjin.jpg',
}

type Props = Parameters<typeof EpisodioRiga>[0]

function monta(props: Partial<Props> = {}) {
  const onRivela = vi.fn()
  const onSegna = vi.fn()
  render(
    <MemoryRouter>
      <EpisodioRiga episodio={EPISODIO} visto={false} evidenziato={false} nascosto={false} onRivela={onRivela} onSegna={onSegna} {...props} />
    </MemoryRouter>,
  )
  return { onRivela, onSegna }
}

describe('EpisodioRiga', () => {
  it('mostra titolo, numero, durata, data, voto, trama e fotogramma', () => {
    monta()
    expect(screen.getByRole('heading', { name: 'Anjin' })).toBeInTheDocument()
    expect(screen.getByText(/^E4 · 63 min · /)).toHaveTextContent(new Date('2024-02-27').toLocaleDateString('it-IT'))
    expect(screen.getByText('★ 8.1')).toBeInTheDocument()
    expect(screen.getByText('Un pilota inglese naufraga in Giappone.')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Anjin' })).toHaveAttribute('src', expect.stringContaining('/anjin.jpg'))
  })

  it('senza durata, data e voto resta il numero, senza puntini in più', () => {
    monta({ episodio: { ...EPISODIO, runtime: null, airDate: null, voteAverage: 0 } })
    expect(screen.getByText('E4')).toBeInTheDocument()
    expect(screen.queryByText(/★/)).toBeNull()
    expect(screen.queryByText(/min/)).toBeNull()
  })

  it('«Prossimo» c’è solo sull’episodio da cui riprendere', () => {
    monta()
    expect(screen.queryByText('Prossimo')).toBeNull()
  })

  it('l’episodio da cui riprendere porta l’etichetta «Prossimo»', () => {
    monta({ prossimo: true })
    expect(screen.getByText('Prossimo')).toBeInTheDocument()
  })

  it('nascosto: niente trama nel DOM, il fotogramma non si descrive, e «Mostra la trama» la chiede', async () => {
    const { onRivela } = monta({ nascosto: true })
    expect(screen.queryByText('Un pilota inglese naufraga in Giappone.')).toBeNull()
    expect(screen.queryByRole('img', { name: 'Anjin' })).toBeNull()
    // Il titolo e i dati non sono spoiler: restano.
    expect(screen.getByRole('heading', { name: 'Anjin' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: "Mostra la trama dell'episodio 4" }))
    expect(onRivela).toHaveBeenCalledTimes(1)
  })

  it('la spunta dice cosa farà, e lo fa', async () => {
    const { onSegna } = monta()
    await userEvent.click(screen.getByRole('button', { name: 'Segna come visto' }))
    expect(onSegna).toHaveBeenCalledTimes(1)
  })

  it('visto, la spunta serve a toglierlo', () => {
    monta({ visto: true })
    expect(screen.getByRole('button', { name: 'Segna come da vedere' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Segna come visto' })).toBeNull()
  })

  it('senza login non c’è la spunta: non ci sarebbe dove salvarla', () => {
    monta({ onSegna: undefined })
    expect(screen.queryByRole('button', { name: /Segna come/ })).toBeNull()
  })

  it('un episodio della videoteca si guarda dal suo fotogramma; gli altri non hanno «▶»', () => {
    monta()
    expect(screen.queryByRole('link', { name: "Guarda l'episodio 4" })).toBeNull()
  })

  it('il «▶» porta al lettore, anche senza fotogramma', () => {
    monta({
      episodio: { ...EPISODIO, stillPath: null },
      guarda: { to: '/streaming/jf-ep4', titolo: 'Shōgun · S1E4', file: 'Shogun.S01E04.mkv' },
    })
    expect(screen.getByRole('link', { name: "Guarda l'episodio 4" })).toHaveAttribute('href', '/streaming/jf-ep4')
  })
})
