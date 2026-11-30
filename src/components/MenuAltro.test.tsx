import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MenuAltro from './MenuAltro'

// Il menu delle azioni rare: si apre, si chiude scegliendo, con Esc o
// cliccando fuori; il contenuto resta montato anche chiuso.

describe('MenuAltro', () => {
  it('si apre, e scegliendo un’azione si chiude', async () => {
    const scollega = vi.fn()
    render(
      <MenuAltro>
        <button onClick={scollega}>Scollega la cartella</button>
      </MenuAltro>,
    )
    const altro = screen.getByRole('button', { name: '⋯ Altro' })
    expect(screen.queryByRole('button', { name: 'Scollega la cartella' })).toBeNull()
    await userEvent.click(altro)
    expect(altro).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Scollega la cartella' }))
    expect(scollega).toHaveBeenCalled()
    expect(altro).toHaveAttribute('aria-expanded', 'false')
  })

  it('Esc e un clic fuori la chiudono; chiusa, il contenuto resta nella pagina', async () => {
    render(
      <>
        <p>fuori</p>
        <MenuAltro>
          <input aria-label="file" type="file" />
        </MenuAltro>
      </>,
    )
    const altro = screen.getByRole('button', { name: '⋯ Altro' })
    await userEvent.click(altro)
    await userEvent.keyboard('{Escape}')
    expect(altro).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(altro)
    await userEvent.click(screen.getByText('fuori'))
    expect(altro).toHaveAttribute('aria-expanded', 'false')
    expect(document.querySelector('input[type="file"]')).not.toBeNull()
  })
})
