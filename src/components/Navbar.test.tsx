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
  localStorage.clear()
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
      '🎬 Videoteca', '🩺 Salute', '🧳 Valigia', '💬 Cerca nei dialoghi', '📅 Il tuo anno in videoteca',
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

// Sul computer le voci stanno in una capsula e quella della pagina aperta è
// una pillola piena. Il colore lo vede l'occhio; ciò che dice dove si è a chi
// non lo vede, e ai test, è `aria-current`: una sola voce per volta.
describe('Navbar, la capsula del computer', () => {
  const accese = () =>
    [...screen.getAllByRole('link'), ...screen.getAllByRole('button')]
      .filter((e) => e.getAttribute('aria-current') === 'page')
      .map((e) => e.textContent?.replace('▾', '').trim())

  it('la voce della pagina aperta lo dichiara, e solo lei', () => {
    monta('/search')
    expect(screen.getByRole('link', { name: 'Cerca' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Sala' })).not.toHaveAttribute('aria-current')
    expect(accese()).toEqual(['Cerca'])
  })

  it('nella Cineteca è accesa la Videoteca; negli strumenti la loro tendina, non la Videoteca', () => {
    const cineteca = monta('/streaming/cineteca')
    expect(accese()).toEqual(['🎬 Videoteca'])
    cineteca.unmount()

    monta('/streaming/salute')
    expect(screen.getByRole('button', { name: /🧰 Strumenti/ })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: '🎬 Videoteca' })).not.toHaveAttribute('aria-current')
    expect(accese()).toEqual(['🧰 Strumenti'])
  })

  it('in una pagina di una tendina è accesa la tendina, e dentro la sua voce', async () => {
    const utente = userEvent.setup()
    monta('/premi')
    const scopri = screen.getByRole('button', { name: /Scopri/ })
    expect(scopri).toHaveAttribute('aria-current', 'page')
    await utente.click(scopri)
    expect(screen.getByRole('link', { name: '🏅 Premi' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: '📚 Saghe' })).not.toHaveAttribute('aria-current')
  })

  it('le tre tendine si aprono, una per volta', async () => {
    const utente = userEvent.setup()
    monta()
    for (const [tendina, voce] of [
      [/Le mie liste/, 'Da vedere'],
      [/Scopri/, '🗓️ In arrivo'],
      [/🧰 Strumenti/, '🩺 Salute'],
    ] as const) {
      const pulsante = screen.getByRole('button', { name: tendina })
      expect(pulsante).toHaveAttribute('aria-expanded', 'false')
      await utente.click(pulsante)
      expect(pulsante).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getByRole('link', { name: voce })).toBeInTheDocument()
      // Andando alla tendina dopo, il mouse esce da questa, che si richiude.
      await utente.unhover(pulsante)
      expect(pulsante).toHaveAttribute('aria-expanded', 'false')
    }
  })

  it('le icone a destra tengono il loro nome: cerca, Guida, Impostazioni', () => {
    monta('/guida')
    expect(screen.getByRole('button', { name: 'Cerca ovunque' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Guida' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Impostazioni' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('button', { name: 'Esci' })).toBeInTheDocument()
  })

  it('col profilo bambini la capsula ha solo Videoteca e Cineteca', () => {
    localStorage.setItem('ciak:profilo-bambini', JSON.stringify({ eta: 10, impronta: 'abc' }))
    monta('/streaming/cineteca')
    const barra = screen.getByRole('navigation', { name: 'Menu principale' })
    expect(within(barra).getAllByRole('link').map((l) => l.textContent)).toEqual(['🎬 Videoteca', '🎞️ Cineteca'])
    expect(within(barra).getByRole('link', { name: '🎞️ Cineteca' })).toHaveAttribute('aria-current', 'page')
    // «end»: la Videoteca non resta accesa anche dentro la Cineteca.
    expect(within(barra).getByRole('link', { name: '🎬 Videoteca' })).not.toHaveAttribute('aria-current')
    expect(screen.queryByRole('button', { name: /Scopri/ })).toBeNull()
  })
})
