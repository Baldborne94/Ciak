import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ProfiloBambiniImpostazioni from './ProfiloBambiniImpostazioni'

beforeEach(() => localStorage.clear())

describe('ProfiloBambiniImpostazioni', () => {
  it('chiede il PIN due volte uguale, poi si attiva e lo dice', async () => {
    render(<ProfiloBambiniImpostazioni />)
    await userEvent.selectOptions(screen.getByLabelText(/Fino a/), '6')
    await userEvent.type(screen.getByLabelText('PIN per uscire'), '1234')
    await userEvent.type(screen.getByLabelText('Di nuovo'), '1235')
    await userEvent.click(screen.getByRole('button', { name: 'Attiva su questo dispositivo' }))
    expect(screen.getByRole('alert')).toHaveTextContent('I due PIN non sono uguali.')
    await userEvent.clear(screen.getByLabelText('Di nuovo'))
    await userEvent.type(screen.getByLabelText('Di nuovo'), '1234')
    await userEvent.click(screen.getByRole('button', { name: 'Attiva su questo dispositivo' }))
    expect(await screen.findByText(/È attivo su questo dispositivo, fino a 6 anni/)).toBeInTheDocument()
    expect(localStorage.getItem('ciak:profilo-bambini')).not.toContain('1234')
  })

  it('un PIN che non è di quattro cifre no', async () => {
    render(<ProfiloBambiniImpostazioni />)
    await userEvent.type(screen.getByLabelText('PIN per uscire'), '12')
    await userEvent.type(screen.getByLabelText('Di nuovo'), '12')
    await userEvent.click(screen.getByRole('button', { name: 'Attiva su questo dispositivo' }))
    expect(screen.getByRole('alert')).toHaveTextContent('quattro cifre')
  })
})
