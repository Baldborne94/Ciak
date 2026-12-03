import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import MenuATendina from './MenuATendina'

const VOCI = [
  { to: '/in-arrivo', label: 'In arrivo' },
  { to: '/premi', label: '🏅 Premi' },
]

const monta = (attivo = false) =>
  render(
    <MemoryRouter>
      <ul>
        <MenuATendina etichetta="Scopri" voci={VOCI} attivo={attivo} />
      </ul>
      <p>fuori</p>
    </MemoryRouter>,
  )

describe('MenuATendina', () => {
  it('parte chiusa; al clic mostra le voci e lo dichiara', async () => {
    monta()
    const pulsante = screen.getByRole('button', { name: /Scopri/ })
    expect(pulsante).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('link', { name: 'In arrivo' })).toBeNull()
    await userEvent.click(pulsante)
    expect(pulsante).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('link', { name: '🏅 Premi' })).toHaveAttribute('href', '/premi')
  })

  it('si chiude con Esc e con un clic fuori', async () => {
    monta()
    await userEvent.click(screen.getByRole('button', { name: /Scopri/ }))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('link', { name: 'In arrivo' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: /Scopri/ }))
    await userEvent.click(screen.getByText('fuori'))
    expect(screen.queryByRole('link', { name: 'In arrivo' })).toBeNull()
  })

  it('dalla tastiera Invio apre e richiude', async () => {
    monta()
    screen.getByRole('button', { name: /Scopri/ }).focus()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('link', { name: 'In arrivo' })).toBeInTheDocument()
    await userEvent.keyboard('{Enter}')
    expect(screen.queryByRole('link', { name: 'In arrivo' })).toBeNull()
  })

  it('in una delle sue pagine il pulsante dice che si è lì', () => {
    monta(true)
    expect(screen.getByRole('button', { name: /Scopri/ })).toHaveAttribute('aria-current', 'page')
  })
})
