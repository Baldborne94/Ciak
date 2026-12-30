// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { it, expect, vi } from 'vitest'
import IdealePage from './IdealePage'

const utente = { id: 'utente' }
const elenco = {
  casaCollegata: true, cartella: null, video: [], nonRiproducibili: [], archivio: new Map(),
  archivioPronto: true, caricato: true, carica: vi.fn(), letture: 1,
}
vi.mock('../lib/auth', () => ({ useAuth: () => ({ user: utente }) }))
vi.mock('../lib/useElencoVideoteca', () => ({ useElencoVideoteca: () => elenco }))
vi.mock('../lib/userTitles', () => ({ listAll: async () => [] }))
vi.mock('../lib/tmdb', () => ({ posterUrl: () => null }))

it('senza film selezionati spiega come iniziare e rilegge solo a pagina attiva', async () => {
  const { unmount } = render(<MemoryRouter><IdealePage /></MemoryRouter>)
  expect(await screen.findByText(/Aggiungi un film ai preferiti/)).toBeVisible()
  const visibilita = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(elenco.carica).not.toHaveBeenCalled()
  visibilita.mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(elenco.carica).toHaveBeenCalledTimes(1)
  unmount()
  document.dispatchEvent(new Event('visibilitychange'))
  expect(elenco.carica).toHaveBeenCalledTimes(1)
  visibilita.mockRestore()
})