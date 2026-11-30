import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import VistaVideoteca from './VistaVideoteca'
import { leggiVistaVideoteca } from '../lib/viaggioCineteca'

// L'interruttore fra elenco e cineteca: la vista in cui si è non è un link, e
// quella scelta resta per la prossima volta.

describe('VistaVideoteca', () => {
  it('dall’elenco si va in cineteca, e la scelta resta', async () => {
    render(
      <MemoryRouter>
        <VistaVideoteca attuale="elenco" />
      </MemoryRouter>,
    )
    const viste = screen.getByRole('navigation', { name: 'Vista della videoteca' })
    expect(viste).toHaveTextContent('☰ Elenco')
    expect(screen.queryByRole('link', { name: '☰ Elenco' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: '🎞️ Cineteca' }))
    expect(leggiVistaVideoteca()).toBe('cineteca')
  })

  it('dalla cineteca si torna all’elenco, e anche questa scelta resta', async () => {
    render(
      <MemoryRouter>
        <VistaVideoteca attuale="cineteca" />
      </MemoryRouter>,
    )
    await userEvent.click(screen.getByRole('link', { name: '☰ Elenco' }))
    expect(leggiVistaVideoteca()).toBe('elenco')
  })
})
