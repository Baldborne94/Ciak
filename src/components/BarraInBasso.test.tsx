import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import BarraInBasso from './BarraInBasso'
import { useAuth } from '../lib/auth'
import { useProfiloBambini } from '../lib/useProfiloBambini'
import { EVENTO_APRI_MENU } from '../lib/barraInBasso'

vi.mock('../lib/auth', () => ({ useAuth: vi.fn() }))
vi.mock('../lib/useProfiloBambini', () => ({ useProfiloBambini: vi.fn() }))

beforeEach(() => {
  vi.mocked(useAuth).mockReturnValue({ user: { id: 'u1' } } as unknown as ReturnType<typeof useAuth>)
  vi.mocked(useProfiloBambini).mockReturnValue(null)
})

const monta = (percorso = '/') =>
  render(
    <MemoryRouter initialEntries={[percorso]}>
      <BarraInBasso />
    </MemoryRouter>,
  )

describe('BarraInBasso', () => {
  it('ha le destinazioni di tutti i giorni, e dice dove si è', () => {
    monta('/streaming/salute')
    const barra = screen.getByRole('navigation', { name: 'Barra di navigazione' })
    expect(within(barra).getAllByRole('link').map((l) => l.textContent)).toEqual(['🏠Sala', '🔎Cerca', '🎬Videoteca', '📋Liste'])
    expect(within(barra).getByRole('link', { name: /Videoteca/ })).toHaveAttribute('aria-current', 'page')
    expect(within(barra).getByRole('link', { name: /Sala/ })).not.toHaveAttribute('aria-current')
  })

  it('«Altro» apre il menu intero', async () => {
    const aperto = vi.fn()
    window.addEventListener(EVENTO_APRI_MENU, aperto)
    monta()
    await userEvent.click(screen.getByRole('button', { name: /Altro/ }))
    expect(aperto).toHaveBeenCalled()
    window.removeEventListener(EVENTO_APRI_MENU, aperto)
  })

  it('toccando la voce della pagina in cui si è si torna in cima', async () => {
    const scorri = vi.fn()
    window.scrollTo = scorri as unknown as typeof window.scrollTo
    monta('/')
    await userEvent.click(screen.getByRole('link', { name: /Sala/ }))
    expect(scorri).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
  })

  it('non c’è senza login, col profilo bambini, nel lettore e nella Cineteca', () => {
    vi.mocked(useAuth).mockReturnValue({ user: null } as unknown as ReturnType<typeof useAuth>)
    const { unmount } = monta()
    expect(screen.queryByRole('navigation')).toBeNull()
    unmount()
    vi.mocked(useAuth).mockReturnValue({ user: { id: 'u1' } } as unknown as ReturnType<typeof useAuth>)
    vi.mocked(useProfiloBambini).mockReturnValue({ eta: 7 } as unknown as ReturnType<typeof useProfiloBambini>)
    const b = monta()
    expect(screen.queryByRole('navigation')).toBeNull()
    b.unmount()
    vi.mocked(useProfiloBambini).mockReturnValue(null)
    for (const p of ['/streaming/loc-abc', '/streaming/cineteca']) {
      const m = monta(p)
      expect(screen.queryByRole('navigation'), p).toBeNull()
      m.unmount()
    }
  })
})
