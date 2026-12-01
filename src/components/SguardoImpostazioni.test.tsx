import { describe, it, expect, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import SguardoImpostazioni from './SguardoImpostazioni'
import { CHIAVE_SENSIBILITA, leggiSensibilita } from '../lib/sguardoMouse'

describe('SguardoImpostazioni', () => {
  beforeEach(() => localStorage.clear())

  it('la sensibilità del mouse si sceglie per il dispositivo, e la Cineteca la legge', () => {
    render(<SguardoImpostazioni />)
    const cursore = screen.getByRole('slider', { name: /Sensibilità del mouse/ })
    expect(screen.getByRole('region', { name: 'Lo sguardo nella Cineteca' })).toHaveTextContent('×1')
    fireEvent.change(cursore, { target: { value: '0.5' } })
    expect(screen.getByRole('region', { name: 'Lo sguardo nella Cineteca' })).toHaveTextContent('×0,5')
    expect(localStorage.getItem(CHIAVE_SENSIBILITA)).toBe('0.5')
    expect(leggiSensibilita()).toBe(0.5)
  })
})
