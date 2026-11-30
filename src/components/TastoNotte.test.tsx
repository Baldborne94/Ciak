import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import TastoNotte from './TastoNotte'

describe('TastoNotte', () => {
  it('si accende e dice se è acceso', async () => {
    const alterna = vi.fn()
    const { rerender } = render(<TastoNotte attiva={false} disponibile alterna={alterna} />)
    const tasto = screen.getByRole('button', { name: 'Modalità notte' })
    expect(tasto).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(tasto)
    expect(alterna).toHaveBeenCalledOnce()
    rerender(<TastoNotte attiva disponibile alterna={alterna} />)
    expect(tasto).toHaveAttribute('aria-pressed', 'true')
  })

  it('dove il suono non si elabora resta spento e dice il perché', () => {
    render(<TastoNotte attiva disponibile={false} alterna={() => {}} />)
    const tasto = screen.getByRole('button', { name: 'Modalità notte' })
    expect(tasto).toBeDisabled()
    expect(tasto).toHaveAttribute('aria-pressed', 'false')
    expect(tasto.title).toMatch(/server di casa/)
  })
})
