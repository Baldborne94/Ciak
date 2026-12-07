import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import TrailerTitolo from './TrailerTitolo'
import type { TrailerScelto } from '../lib/useTrailerScelto'

// La sezione del trailer: dove il trailer va già in cima alla scheda non lo
// ripete, ma lo fa guardare lassù.

vi.mock('../lib/auth', () => ({ useAuth: () => ({ user: { id: 'u' } }) }))
vi.mock('../lib/toastCtx', () => ({ useToast: () => ({ showToast: () => {} }) }))

const scelta = (scelto: string | null = null): TrailerScelto => ({ scelto, salva: vi.fn(async () => {}), ripristina: vi.fn(async () => {}) })

describe('TrailerTitolo', () => {
  it('col trailer in testata niente secondo riquadro: «▶ Guarda il trailer» lo mostra lassù', async () => {
    const onGuarda = vi.fn()
    render(<TrailerTitolo titolo="Alien" trailerTmdb="abc" scelta={scelta()} inTestata onGuarda={onGuarda} />)
    expect(screen.queryByRole('img', { name: 'Trailer' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: '▶ Guarda il trailer' }))
    expect(onGuarda).toHaveBeenCalled()
    // Il modo di cambiarlo resta.
    expect(screen.getByRole('button', { name: /Non è quello giusto/ })).toBeInTheDocument()
  })

  it('senza trailer in testata c’è il riquadro di sempre, col trailer scelto da te', () => {
    render(<TrailerTitolo titolo="Alien" trailerTmdb="abc" scelta={scelta('mio')} />)
    expect(screen.getByRole('img', { name: 'Trailer' })).toHaveAttribute('src', expect.stringContaining('/vi/mio/'))
    expect(screen.getByText('scelto da te')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '▶ Guarda il trailer' })).toBeNull()
  })
})
