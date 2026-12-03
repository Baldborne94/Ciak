import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import IndiceScheda from './IndiceScheda'

describe('IndiceScheda', () => {
  it('porta alla sezione scelta, senza cambiare indirizzo', async () => {
    const sezione = document.createElement('section')
    sezione.id = 'cast'
    sezione.scrollIntoView = vi.fn()
    document.body.appendChild(sezione)
    render(<IndiceScheda voci={[{ id: 'trailer', label: '🎬 Trailer' }, { id: 'cast', label: '🎭 Cast' }]} />)
    await userEvent.click(screen.getByRole('button', { name: '🎭 Cast' }))
    expect(sezione.scrollIntoView).toHaveBeenCalled()
    expect(window.location.hash).toBe('')
    sezione.remove()
  })

  it('con una sezione sola non serve, e non c’è', () => {
    render(<IndiceScheda voci={[{ id: 'scheda-tecnica', label: '📋 Scheda tecnica' }]} />)
    expect(screen.queryByRole('navigation', { name: 'Vai a' })).toBeNull()
  })
})
