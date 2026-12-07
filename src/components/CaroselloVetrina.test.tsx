import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import CaroselloVetrina, { PAUSA_MS } from './CaroselloVetrina'
import { custodia } from '../lib/negozioProva'
import type { PrimoPiano } from '../lib/vetrina'

// Il carosello in cima alla videoteca: un titolo alla volta, che cambia da
// solo ma non mentre lo si guarda, e mai per chi ha chiesto meno animazioni.

vi.mock('../lib/tmdb', async (originale) => ({
  ...(await originale<typeof import('../lib/tmdb')>()),
  getRetroCustodia: vi.fn(async (_tipo: string, id: number) => ({
    trama: `Trama di ${id}`,
    slogan: null,
    immagine: `/sfondo-${id}.jpg`,
    durata: 100,
    trailer: null,
    logo: id === 679 ? '/logo-aliens.svg' : null,
    voto: 8,
  })),
}))

const aliens = custodia('Aliens', { chiavi: ['movie-679'], inCorso: '2026-11-29T21:00:00Z', generi: [878] }, { stato: 'riprendi' })
const shogun = custodia('Shōgun', { tipo: 'serie', chiavi: ['tv-126308'] }, { episodio: 'S1E2' })
const saga = custodia('Alien: la saga', { tipo: 'cofanetto', chiavi: ['movie-348', 'movie-679'] }, { titolo: 'Alien', chiave: 'movie-348' })
const voci: PrimoPiano[] = [
  { custodia: aliens, motivo: 'Continua a guardare' },
  { custodia: shogun, motivo: 'Appena arrivato' },
  { custodia: saga, motivo: 'Il commesso consiglia' },
]

function monta(v = voci, onGuarda = vi.fn(), onTogli = vi.fn()) {
  render(
    <MemoryRouter>
      <CaroselloVetrina voci={v} nomiGeneri={new Map([[878, 'Fantascienza']])} onGuarda={onGuarda} onTogli={onTogli} />
    </MemoryRouter>,
  )
  return { onGuarda, onTogli, carosello: screen.getByRole('region', { name: 'In primo piano' }) }
}

describe('CaroselloVetrina', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('mostra un titolo alla volta: il logo al posto del titolo, col titolo per nome', async () => {
    const { carosello } = monta()
    // Il logo è un'immagine che si chiama come il film: un SVG si chiede in PNG.
    const logo = await within(carosello).findByRole('img', { name: 'Aliens' })
    expect(logo).toHaveAttribute('src', expect.stringContaining('/logo-aliens.png'))
    expect(within(carosello).getByRole('heading', { name: 'Aliens' })).toBeInTheDocument()
    expect(within(carosello).getByText('★ 8,0 · Film · 1 h 40 min · Fantascienza')).toBeInTheDocument()
    // Degli altri non c'è niente da cliccare.
    expect(within(carosello).queryByRole('heading', { name: 'Shōgun' })).toBeNull()
    expect(within(carosello).getAllByRole('button', { name: /^▶/ })).toHaveLength(1)
  })

  it('un logo che non arriva lascia il titolo scritto', async () => {
    const { carosello } = monta()
    fireEvent.error(await within(carosello).findByRole('img', { name: 'Aliens' }))
    expect(within(carosello).queryByRole('img', { name: 'Aliens' })).toBeNull()
    expect(within(carosello).getByRole('heading', { name: 'Aliens' })).toHaveTextContent('Aliens')
  })

  it('i pallini portano al titolo, e dicono quale è mostrato', () => {
    const { carosello, onGuarda } = monta()
    const pallini = within(within(carosello).getByRole('group', { name: 'Titoli in primo piano' })).getAllByRole('button')
    expect(pallini).toHaveLength(3)
    expect(pallini[0]).toHaveAttribute('aria-current', 'true')
    fireEvent.click(within(carosello).getByRole('button', { name: 'In primo piano: Shōgun (2 di 3)' }))
    expect(within(carosello).getByRole('heading', { name: 'Shōgun' })).toBeInTheDocument()
    expect(pallini[1]).toHaveAttribute('aria-current', 'true')
    fireEvent.click(within(carosello).getByRole('button', { name: '▶ Guarda S1E2' }))
    expect(onGuarda).toHaveBeenCalledWith(shogun)
    // Con le frecce, da un pallino: oltre l'ultimo si torna al primo.
    fireEvent.keyDown(pallini[1], { key: 'ArrowRight' })
    fireEvent.keyDown(pallini[2], { key: 'ArrowRight' })
    expect(within(carosello).getByRole('heading', { name: 'Aliens' })).toBeInTheDocument()
  })

  it('cambia da solo, ma non mentre ci si sta sopra', () => {
    const { carosello } = monta()
    act(() => void vi.advanceTimersByTime(PAUSA_MS + 50))
    expect(within(carosello).getByRole('heading', { name: 'Shōgun' })).toBeInTheDocument()
    fireEvent.mouseEnter(carosello)
    act(() => void vi.advanceTimersByTime(PAUSA_MS * 3))
    expect(within(carosello).getByRole('heading', { name: 'Shōgun' })).toBeInTheDocument()
    fireEvent.mouseLeave(carosello)
    act(() => void vi.advanceTimersByTime(PAUSA_MS + 50))
    expect(within(carosello).getByRole('heading', { name: 'Alien: la saga' })).toBeInTheDocument()
  })

  it('con meno animazioni non cambia da solo: si usano i pallini', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), addEventListener: () => {}, removeEventListener: () => {} }))
    const { carosello } = monta()
    act(() => void vi.advanceTimersByTime(PAUSA_MS * 3))
    expect(within(carosello).getByRole('heading', { name: 'Aliens' })).toBeInTheDocument()
  })

  it('una saga propone il suo film e non ha una scheda; ciò che è in corso si può togliere', () => {
    const { carosello, onTogli } = monta()
    expect(within(carosello).getByRole('link', { name: 'ⓘ Dettagli' })).toHaveAttribute('href', '/title/movie/679')
    fireEvent.click(within(carosello).getByRole('button', { name: '✕ Togli da Continua a guardare' }))
    expect(onTogli).toHaveBeenCalledWith(aliens)
    fireEvent.click(within(carosello).getByRole('button', { name: 'In primo piano: Alien: la saga (3 di 3)' }))
    expect(within(carosello).getByRole('button', { name: '▶ Guarda «Alien»' })).toBeInTheDocument()
    expect(within(carosello).queryByRole('link', { name: 'ⓘ Dettagli' })).toBeNull()
    expect(within(carosello).queryByRole('button', { name: /Togli/ })).toBeNull()
  })

  it('un titolo solo: niente pallini, e niente da far girare', () => {
    const { carosello } = monta([voci[0]])
    expect(within(carosello).queryByRole('group', { name: 'Titoli in primo piano' })).toBeNull()
  })

  it('se il titolo mostrato sparisce (tolto) si torna al primo', () => {
    const { rerender } = render(
      <MemoryRouter>
        <CaroselloVetrina voci={voci} nomiGeneri={new Map()} onGuarda={() => {}} onTogli={() => {}} />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'In primo piano: Shōgun (2 di 3)' }))
    rerender(
      <MemoryRouter>
        <CaroselloVetrina voci={[voci[0], voci[2]]} nomiGeneri={new Map()} onGuarda={() => {}} onTogli={() => {}} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: 'Aliens' })).toBeInTheDocument()
  })
})
