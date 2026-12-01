import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FilaScorrevole from './FilaScorrevole'

// Le misure di una fila: jsdom non impagina, gliele si dà.
function misure(el: HTMLElement, { larga, piena, scorsa }: { larga: number; piena: number; scorsa: number }) {
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: larga })
  Object.defineProperty(el, 'scrollWidth', { configurable: true, value: piena })
  Object.defineProperty(el, 'scrollLeft', { configurable: true, value: scorsa, writable: true })
}

describe('FilaScorrevole', () => {
  it('niente barra: le frecce compaiono dove c’è altro da vedere, e scorrono di una schermata', async () => {
    render(
      <FilaScorrevole etichetta="Continua a guardare">
        <li>Uno</li>
      </FilaScorrevole>,
    )
    const fila = screen.getByRole('list', { name: 'Continua a guardare' })
    // Ci sta tutto: niente frecce.
    expect(screen.queryByRole('button')).toBeNull()

    const scorri = vi.fn()
    fila.scrollBy = scorri as unknown as typeof fila.scrollBy
    misure(fila, { larga: 1000, piena: 3000, scorsa: 0 })
    fireEvent.scroll(fila)
    expect(screen.queryByRole('button', { name: 'Continua a guardare: scorri indietro' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Continua a guardare: scorri avanti' }))
    expect(scorri).toHaveBeenCalledWith({ left: 850, behavior: 'smooth' })

    // In fondo: solo indietro.
    misure(fila, { larga: 1000, piena: 3000, scorsa: 2000 })
    fireEvent.scroll(fila)
    expect(screen.getByRole('button', { name: 'Continua a guardare: scorri indietro' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continua a guardare: scorri avanti' })).toBeNull()
  })
})
