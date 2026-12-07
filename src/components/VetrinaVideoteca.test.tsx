import { beforeEach, describe, it, expect, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { render as monta, screen, within } from '@testing-library/react'
import type { ReactElement } from 'react'
import userEvent from '@testing-library/user-event'
import VetrinaVideoteca from './VetrinaVideoteca'
import { custodia } from '../lib/negozioProva'
import { vocePerGriglia } from '../lib/grigliaVideoteca'

// La vetrina: in primo piano ciò che stavi guardando, col suo fotogramma e
// «Riprendi»; sotto, le file di schede. Qui il clic fa partire il disco.

// «ⓘ Dettagli» è un collegamento: serve un router attorno.
const render = (ui: ReactElement) => {
  const esito = monta(<MemoryRouter>{ui}</MemoryRouter>)
  return { ...esito, rerender: (altro: ReactElement) => esito.rerender(<MemoryRouter>{altro}</MemoryRouter>) }
}

vi.mock('../lib/userTitles', () => ({ listAll: vi.fn(async () => []) }))
// Senza un utente i tolti restano sul dispositivo (useTolti): qui basta questo.
vi.mock('../lib/auth', () => ({ useAuth: () => ({ user: null }) }))
vi.mock('../lib/tmdb', async (originale) => ({
  ...(await originale<typeof import('../lib/tmdb')>()),
  getRetroCustodia: vi.fn(async () => ({ trama: 'I marines tornano su LV-426.', slogan: 'Questa volta è guerra', immagine: '/aliens-sfondo.jpg', durata: 137, trailer: null, logo: null, voto: 7.9 })),
}))

describe('VetrinaVideoteca', () => {
  const aliens = custodia('Aliens', { chiavi: ['movie-679'], inCorso: '2026-11-29T21:00:00Z' }, { stato: 'riprendi' })
  const shogun = custodia('Shōgun', { tipo: 'serie', chiavi: ['tv-126308'], inCorso: '2026-11-20T21:00:00Z' }, { episodio: 'S1E2' })
  const song = custodia('Song of the Sea', { aggiunto: '2026-11-28T10:00:00Z' })
  const vecchio = custodia('Vecchio', { aggiunto: '2025-01-01T10:00:00Z' })

  it('in primo piano l’ultimo in corso, col suo sfondo, e «Riprendi» fa partire il disco', async () => {
    const onGuarda = vi.fn()
    render(<VetrinaVideoteca custodie={[aliens, shogun, song, vecchio]} userId="u" nomiGeneri={new Map()} vocePer={(c) => vocePerGriglia(c)} onGuarda={onGuarda} />)
    const primo = screen.getByRole('region', { name: 'In primo piano' })
    expect(within(primo).getByRole('heading', { name: 'Aliens' })).toBeInTheDocument()
    expect(await within(primo).findByText('Questa volta è guerra')).toBeInTheDocument()
    expect(primo.querySelector('img')?.getAttribute('src')).toContain('/aliens-sfondo.jpg')
    // Come su una piattaforma: voto, durata, due righe di trama e la scheda a un clic.
    expect(within(primo).getByText('★ 7,9 · Film · 2 h 17 min')).toBeInTheDocument()
    expect(within(primo).getByText('I marines tornano su LV-426.')).toBeInTheDocument()
    expect(within(primo).getByRole('link', { name: 'ⓘ Dettagli' })).toHaveAttribute('href', '/title/movie/679')
    await userEvent.click(within(primo).getByRole('button', { name: '▶ Riprendi' }))
    expect(onGuarda).toHaveBeenCalledWith(aliens)
  })

  it('le file: in corso (tutti, anche quello in primo piano), gli ultimi arrivi, i consigli del commesso', async () => {
    const onGuarda = vi.fn()
    render(<VetrinaVideoteca custodie={[aliens, shogun, song, vecchio]} userId="u" nomiGeneri={new Map()} vocePer={(c) => vocePerGriglia(c)} onGuarda={onGuarda} />)
    const inCorso = screen.getByRole('region', { name: 'Continua a guardare' })
    expect(within(inCorso).getAllByRole('listitem')).toHaveLength(2)
    await userEvent.click(within(inCorso).getByRole('button', { name: /^Shōgun/ }))
    expect(onGuarda).toHaveBeenCalledWith(shogun)
    // Del primo giorno della videoteca non c'è niente di nuovo; Song of the Sea sì.
    expect(within(screen.getByRole('region', { name: 'Aggiunti di recente' })).getAllByRole('listitem')).toHaveLength(1)
    // Il commesso consiglia ciò che non è in corso.
    const consigli = screen.getByRole('region', { name: 'Il commesso consiglia' })
    expect(consigli).toHaveTextContent('Song of the Sea')
    expect(consigli).not.toHaveTextContent('Aliens')
  })

  it('le schede hanno la scena del film e la riga col voto; chi TMDB non conosce tiene la locandina', async () => {
    render(<VetrinaVideoteca custodie={[aliens, shogun, song, vecchio]} userId="u" nomiGeneri={new Map()} vocePer={(c) => vocePerGriglia(c)} onGuarda={() => {}} />)
    const inCorso = screen.getByRole('region', { name: 'Continua a guardare' })
    const scheda = within(inCorso).getByRole('button', { name: /^Aliens/ })
    expect(await within(scheda).findByText('★ 7,9 · Film · Riprendi')).toBeInTheDocument()
    expect(scheda.querySelector('img')?.getAttribute('src')).toContain('/w780/aliens-sfondo.jpg')
    // Song of the Sea non è riconosciuto: niente scena, niente voto, nessuna richiesta.
    const sconosciuta = within(screen.getByRole('region', { name: 'Aggiunti di recente' })).getByRole('button', { name: /^Song of the Sea/ })
    expect(within(sconosciuta).getByText('Film')).toBeInTheDocument()
  })

  describe('sfoltire «Continua a guardare»', () => {
    beforeEach(() => localStorage.clear())
    const oldboy = custodia('Old Boy', { chiavi: ['movie-670'], inCorso: '2026-11-10T21:00:00Z' }, { stato: 'riprendi' })
    const vetrina = (onSegnaVisto = vi.fn()) => (
      <VetrinaVideoteca custodie={[aliens, shogun, oldboy, song]} userId="u" nomiGeneri={new Map()} vocePer={(c) => vocePerGriglia(c)} onGuarda={() => {}} onSegnaVisto={onSegnaVisto} />
    )

    it('col ✕ un titolo esce dalla fila, e non torna (nemmeno fra i consigli)', async () => {
      const { unmount } = render(vetrina())
      const fila = () => screen.getByRole('region', { name: 'Continua a guardare' })
      await userEvent.click(within(fila()).getByRole('button', { name: 'Togli «Old Boy» da Continua a guardare' }))
      expect(within(fila()).queryByRole('button', { name: /^Old Boy/ })).toBeNull()
      expect(screen.getByRole('region', { name: 'Il commesso consiglia' })).not.toHaveTextContent('Old Boy')
      unmount()
      render(vetrina())
      expect(within(fila()).queryByRole('button', { name: /^Old Boy/ })).toBeNull()
      expect(within(fila()).getByRole('button', { name: /^Shōgun/ })).toBeInTheDocument()
    })

    it('un film si segna visto col ✓; una serie no, si toglie soltanto', async () => {
      const onSegnaVisto = vi.fn()
      render(vetrina(onSegnaVisto))
      const fila = screen.getByRole('region', { name: 'Continua a guardare' })
      await userEvent.click(within(fila).getByRole('button', { name: 'Segna «Old Boy» come visto' }))
      expect(onSegnaVisto).toHaveBeenCalledWith(oldboy)
      expect(within(fila).queryByRole('button', { name: /Segna «Shōgun»/ })).toBeNull()
      expect(within(fila).getByRole('button', { name: 'Togli «Shōgun» da Continua a guardare' })).toBeInTheDocument()
    })

    it('anche quello in primo piano si toglie, e al suo posto va il successivo', async () => {
      render(vetrina())
      await userEvent.click(within(screen.getByRole('region', { name: 'In primo piano' })).getByRole('button', { name: '✕ Togli da Continua a guardare' }))
      expect(within(screen.getByRole('region', { name: 'In primo piano' })).getByRole('heading', { name: 'Shōgun' })).toBeInTheDocument()
    })
  })

  it('una fila che cambia ordine riparte dalla prima locandina', () => {
    const vetrina = (custodie: typeof song[]) => (
      <VetrinaVideoteca custodie={custodie} userId={null} nomiGeneri={new Map()} vocePer={(c) => vocePerGriglia(c)} onGuarda={() => {}} />
    )
    const nuovo = custodia('Nuovo', { aggiunto: '2026-11-29T10:00:00Z' })
    const { rerender } = render(vetrina([song, vecchio]))
    const fila = () => within(screen.getByRole('region', { name: 'Aggiunti di recente' })).getByRole('list')
    const prima = fila()
    rerender(vetrina([song, vecchio]))
    expect(fila()).toBe(prima)
    // Un arrivo più recente va in testa: la fila è un'altra, e non resta
    // scorsa dove il browser aveva seguito la locandina di prima.
    rerender(vetrina([song, nuovo, vecchio]))
    expect(within(fila()).getAllByRole('button')[0]).toHaveAccessibleName(/^Nuovo/)
    expect(fila()).not.toBe(prima)
  })
})
