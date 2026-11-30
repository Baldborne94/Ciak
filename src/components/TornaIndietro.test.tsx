import { describe, it, expect, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import TornaIndietro from './TornaIndietro'

function Dove() {
  return <p data-testid="dove">{useLocation().pathname}</p>
}

const monta = (voci: string[]) =>
  render(
    <MemoryRouter initialEntries={voci} initialIndex={voci.length - 1}>
      <TornaIndietro />
      <Routes>
        <Route path="*" element={<Dove />} />
      </Routes>
    </MemoryRouter>,
  )

afterEach(() => window.history.replaceState(null, ''))

describe('TornaIndietro', () => {
  it('in una pagina interna torna a quella di prima', async () => {
    // Come la tiene React Router nel browser: la seconda pagina della scheda.
    window.history.replaceState({ idx: 1 }, '')
    monta(['/search', '/title/movie/550'])
    await userEvent.click(screen.getByRole('button', { name: 'Torna alla pagina di prima' }))
    expect(screen.getByTestId('dove')).toHaveTextContent('/search')
  })

  it('arrivati da fuori (un link condiviso) porta alla Sala invece di uscire da Ciak', async () => {
    monta(['/title/movie/550'])
    await userEvent.click(screen.getByRole('button', { name: 'Torna alla pagina di prima' }))
    expect(screen.getByTestId('dove')).toHaveTextContent(/^\/$/)
  })

  it('nelle pagine della barra in basso non c’è', () => {
    monta(['/search'])
    expect(screen.queryByRole('button', { name: 'Torna alla pagina di prima' })).toBeNull()
  })
})
