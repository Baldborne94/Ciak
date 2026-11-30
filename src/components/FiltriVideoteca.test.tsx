import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FiltriVideoteca from './FiltriVideoteca'
import type { OrdineVideoteca } from '../lib/videoteca'

const monta = (campi: { ordine?: OrdineVideoteca; genere?: number | null; soloDaSistemare?: boolean } = {}) =>
  render(
    <FiltriVideoteca
      query=""
      onQuery={vi.fn()}
      ordine={campi.ordine ?? 'titolo'}
      onOrdine={vi.fn()}
      generi={[{ id: 27, nome: 'Horror', quanti: 3 }]}
      genere={campi.genere ?? null}
      onGenere={vi.fn()}
      daSistemare={2}
      soloDaSistemare={campi.soloDaSistemare ?? false}
      onSoloDaSistemare={vi.fn()}
      onCreaSaga={vi.fn()}
      mostrati={5}
      totale={5}
    />,
  )

describe('FiltriVideoteca sul telefono', () => {
  it('«Filtri» apre e chiude il pannello con ordine, genere, da sistemare e saga', async () => {
    monta()
    const filtri = screen.getByRole('button', { name: 'Filtri' })
    expect(filtri).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(filtri)
    expect(filtri).toHaveAttribute('aria-expanded', 'true')
    const pannello = document.getElementById('filtri-videoteca') as HTMLElement
    for (const nome of ['Ordina la videoteca', 'Filtra per genere']) expect(pannello.querySelector(`[aria-label="${nome}"]`)).not.toBeNull()
    expect(pannello).toHaveTextContent('Da sistemare')
    expect(pannello).toHaveTextContent('Crea una saga')
    // La ricerca resta fuori: si cerca senza aprire niente.
    expect(pannello.querySelector('input[type="search"]')).toBeNull()
  })

  it('dice quanti filtri sono attivi, senza doverlo aprire', () => {
    monta({ ordine: 'aggiunti', genere: 27 })
    expect(screen.getByRole('button', { name: 'Filtri (2)' })).toBeInTheDocument()
  })
})
