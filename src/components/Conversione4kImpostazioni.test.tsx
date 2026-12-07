import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Conversione4kImpostazioni from './Conversione4kImpostazioni'
import { CHIAVE_CONVERSIONE_4K, leggiConversione4k } from '../lib/conversione4k'

describe('Conversione4kImpostazioni', () => {
  beforeEach(() => localStorage.clear())

  it('spenta di partenza, e dice cosa serve per accenderla', () => {
    render(<Conversione4kImpostazioni />)
    const sezione = screen.getByRole('region', { name: 'Conversione in 4K' })
    expect(screen.getByRole('checkbox', { name: /Converti in 4K/ })).not.toBeChecked()
    expect(sezione).toHaveTextContent(/accelerazione hardware accesa in Jellyfin \(Intel QuickSync\)/)
    expect(sezione).toHaveTextContent(/uno alla volta/)
    expect(leggiConversione4k()).toBe(false)
  })

  it('accesa, si ricorda su questo dispositivo e il lettore la legge', async () => {
    const { unmount } = render(<Conversione4kImpostazioni />)
    await userEvent.click(screen.getByRole('checkbox', { name: /Converti in 4K/ }))
    expect(localStorage.getItem(CHIAVE_CONVERSIONE_4K)).toBe('true')
    expect(leggiConversione4k()).toBe(true)
    // Tornando nelle Impostazioni è ancora accesa, e si può spegnere.
    unmount()
    render(<Conversione4kImpostazioni />)
    const scelta = screen.getByRole('checkbox', { name: /Converti in 4K/ })
    expect(scelta).toBeChecked()
    await userEvent.click(scelta)
    expect(leggiConversione4k()).toBe(false)
  })
})
