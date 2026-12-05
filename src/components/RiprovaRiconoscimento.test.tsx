import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import RiprovaRiconoscimento from './RiprovaRiconoscimento'

describe('RiprovaRiconoscimento', () => {
  it('riprova tutti i non riconosciuti in un colpo e dice quanti ha trovato', async () => {
    const onRiprova = vi.fn().mockResolvedValue(12)
    render(<RiprovaRiconoscimento quanti={395} riprovando={false} onRiprova={onRiprova} />)
    await userEvent.click(screen.getByRole('button', { name: '🔎 Riprova a riconoscerli (395)' }))
    expect(onRiprova).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('status')).toHaveTextContent('Riconosciuti 12 titoli.')
  })

  it('se non ne trova nessuno lo dice, e mentre cerca il pulsante aspetta', async () => {
    const { rerender } = render(<RiprovaRiconoscimento quanti={3} riprovando={false} onRiprova={vi.fn().mockResolvedValue(0)} />)
    await userEvent.click(screen.getByRole('button', { name: /Riprova a riconoscerli/ }))
    expect(await screen.findByRole('status')).toHaveTextContent('Nessuno riconosciuto: per questi serve il ✎.')
    rerender(<RiprovaRiconoscimento quanti={3} riprovando onRiprova={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Li cerco su TMDB…' })).toBeDisabled()
  })

  it('senza niente da riconoscere non c’è', () => {
    const { container } = render(<RiprovaRiconoscimento quanti={0} riprovando={false} onRiprova={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })
})
