import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import { EVENTO_APRI_MENU } from '../lib/barraInBasso'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Navbar from './Navbar'
import { useAuth } from '../lib/auth'
import { useIdentityCtx } from '../lib/identityCtx'

vi.mock('../lib/auth', () => ({ useAuth: vi.fn() }))
vi.mock('../lib/identityCtx', () => ({ useIdentityCtx: vi.fn() }))

// Su telefono la navigazione era una striscia che scorreva in orizzontale: di
// tredici voci se ne vedevano quattro, e le altre stavano oltre il bordo senza
// che niente lo segnalasse. Questi test guardano che il menu le mostri tutte.

beforeEach(() => {
  vi.mocked(useAuth).mockReturnValue({
    user: { id: 'u1', email: 'io@ciak.test' },
    signOut: vi.fn(),
  } as unknown as ReturnType<typeof useAuth>)
  vi.mocked(useIdentityCtx).mockReturnValue({
    nickname: null,
    avatarUrl: null,
  } as unknown as ReturnType<typeof useIdentityCtx>)
})

function monta(percorso = '/') {
  return render(
    <MemoryRouter initialEntries={[percorso]}>
      <Navbar />
    </MemoryRouter>,
  )
}

describe('Navbar, il menu compatto', () => {
  it('parte chiuso e lo dichiara', () => {
    monta()
    expect(screen.getByRole('button', { name: /Menu/ })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('navigation', { name: 'Menu principale' })).not.toBeInTheDocument()
  })

  it('aperto, mostra ogni destinazione — comprese quelle che prima finivano fuori schermo', async () => {
    const utente = userEvent.setup()
    monta()
    await utente.click(screen.getByRole('button', { name: /Menu/ }))

    const menu = screen.getByRole('navigation', { name: 'Menu principale' })
    for (const voce of [
      'Sala', 'Cerca', '📊 Statistiche', '❓ Guida',
      '☰ Elenco', '🎞️ Cineteca (3D)', '🩺 Salute', '🧳 Valigia', '💬 Cerca nei dialoghi', '📅 Il tuo anno in videoteca',
      '🗓️ In arrivo', '🏆 Da recuperare', '📚 Saghe', '🏅 Premi',
      'Da vedere', 'In corso', 'Abbandonati', 'Visti & Diario', 'Preferiti',
      'Liste personali', 'Profilo',
    ]) {
      expect(within(menu).getByRole('link', { name: voce }), voce).toBeInTheDocument()
    }
    // La pagina AI (Stasera, Canzone, Foto) è stata tolta.
    expect(within(menu).queryByRole('link', { name: '✨ AI' })).toBeNull()
  })

  it('si richiude, e il pulsante lo dice', async () => {
    const utente = userEvent.setup()
    monta()
    const pulsante = screen.getByRole('button', { name: /Menu/ })

    await utente.click(pulsante)
    expect(pulsante).toHaveAttribute('aria-expanded', 'true')

    await utente.click(pulsante)
    expect(pulsante).toHaveAttribute('aria-expanded', 'false')
  })

  it('«☰ Altro» della barra in basso apre lo stesso menu, con «Esci» dentro', async () => {
    monta()
    act(() => {
      window.dispatchEvent(new Event(EVENTO_APRI_MENU))
    })
    const menu = await screen.findByRole('navigation', { name: 'Menu principale' })
    expect(within(menu).getByRole('button', { name: 'Esci' })).toBeInTheDocument()
    // Toccato di nuovo, si richiude.
    act(() => {
      window.dispatchEvent(new Event(EVENTO_APRI_MENU))
    })
    expect(screen.queryByRole('navigation', { name: 'Menu principale' })).not.toBeInTheDocument()
  })

  it('Esc chiude il menu', async () => {
    const utente = userEvent.setup()
    monta()
    await utente.click(screen.getByRole('button', { name: /Menu/ }))

    await utente.keyboard('{Escape}')

    expect(screen.queryByRole('navigation', { name: 'Menu principale' })).not.toBeInTheDocument()
  })
})

describe('Navbar, il marchio', () => {
  it('porta l’icona dell’app, il teschio di ciak.svg, e si chiama ancora «Ciak»', () => {
    const { container } = monta()
    const marchio = screen.getByRole('link', { name: 'Ciak' })
    expect(marchio).toHaveAttribute('href', '/')
    // Decorativa: alt vuoto, così il nome del link resta quello scritto.
    const icona = container.querySelector('a[href="/"] img')
    expect(icona).toHaveAttribute('src', '/ciak.svg')
    expect(icona).toHaveAttribute('alt', '')
  })
})
