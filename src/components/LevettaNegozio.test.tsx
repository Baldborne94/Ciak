import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import LevettaNegozio from './LevettaNegozio'
import { RAGGIO } from '../lib/levetta'

// jsdom non ha i PointerEvent con le coordinate: un MouseEvent col nome
// giusto (come in Negozio3D.test.tsx).
const dito = (su: Element, tipo: 'pointerdown' | 'pointermove' | 'pointerup', x = 0, y = 0) =>
  fireEvent(su, new MouseEvent(tipo, { bubbles: true, button: 0, clientX: x, clientY: y }))

// jsdom non misura niente: il cerchio sta in (0,0), largo quanto dice lo stile.
function levetta() {
  const onMuovi = vi.fn()
  render(<LevettaNegozio onMuovi={onMuovi} />)
  const el = screen.getByRole('group', { name: 'Levetta per camminare' })
  const lato = RAGGIO * 2 + 44
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width: lato, height: lato, right: lato, bottom: lato, x: 0, y: 0, toJSON: () => ({}) })
  return { el, onMuovi, centro: lato / 2 }
}

describe('LevettaNegozio', () => {
  it('spinta in su si cammina avanti, lasciata ci si ferma', () => {
    const { el, onMuovi, centro } = levetta()
    dito(el, 'pointerdown', centro, centro)
    dito(el, 'pointermove', centro, centro - RAGGIO)
    expect(onMuovi).toHaveBeenLastCalledWith({ avanti: 1, lato: 0, gira: 0, corsa: true })
    dito(el, 'pointerup')
    expect(onMuovi).toHaveBeenLastCalledWith({ avanti: 0, lato: 0, gira: 0 })
  })

  it('senza dito appoggiato, muoversi sopra non fa niente', () => {
    const { el, onMuovi, centro } = levetta()
    dito(el, 'pointermove', centro + RAGGIO, centro)
    expect(onMuovi).not.toHaveBeenCalled()
  })
})
