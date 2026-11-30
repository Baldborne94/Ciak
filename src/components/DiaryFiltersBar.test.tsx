import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DiaryFiltersBar from './DiaryFiltersBar'
import { FILTRI_VUOTI } from '../lib/diaryFilters'

// La barra dei filtri del diario: cosa compare, cosa conta il pulsante del
// telefono, e che «Azzera filtri» riporti davvero tutto a zero.

describe('DiaryFiltersBar', () => {
  it('il menu dei generi compare solo se ci sono generi', () => {
    const { rerender } = render(
      <DiaryFiltersBar filtri={FILTRI_VUOTI} onChange={() => {}} years={['2026']} generi={[]} />,
    )
    expect(screen.queryByLabelText('Genere')).not.toBeInTheDocument()

    rerender(
      <DiaryFiltersBar
        filtri={FILTRI_VUOTI}
        onChange={() => {}}
        years={['2026']}
        generi={[{ id: 27, nome: 'Horror', quanti: 3 }]}
      />,
    )
    expect(screen.getByRole('option', { name: 'Horror (3)' })).toBeInTheDocument()
  })

  it('il pulsante «Filtri» apre e chiude, e dice quanti filtri sono attivi (esclusa la ricerca)', async () => {
    render(
      <DiaryFiltersBar
        filtri={{ ...FILTRI_VUOTI, query: 'alien', anno: '2026', soloConNota: true }}
        onChange={() => {}}
        years={['2026']}
        generi={[]}
      />,
    )
    const pulsante = screen.getByRole('button', { name: 'Filtri (2)' })
    expect(pulsante).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(pulsante)
    expect(pulsante).toHaveAttribute('aria-expanded', 'true')
  })

  it('cambiare un controllo tiene gli altri filtri', async () => {
    const onChange = vi.fn()
    render(
      <DiaryFiltersBar
        filtri={{ ...FILTRI_VUOTI, query: 'alien' }}
        onChange={onChange}
        years={['2026', '2025']}
        generi={[]}
      />,
    )
    await userEvent.selectOptions(screen.getByLabelText('Anno'), '2025')
    expect(onChange).toHaveBeenLastCalledWith({ ...FILTRI_VUOTI, query: 'alien', anno: '2025' })
    await userEvent.selectOptions(screen.getByLabelText('Voto minimo'), '4.5')
    expect(onChange).toHaveBeenLastCalledWith({ ...FILTRI_VUOTI, query: 'alien', votoMin: 4.5 })
  })

  it('«Azzera filtri» compare solo con filtri attivi e riporta tutto a zero', async () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <DiaryFiltersBar filtri={FILTRI_VUOTI} onChange={onChange} years={[]} generi={[]} />,
    )
    expect(screen.queryByRole('button', { name: 'Azzera filtri' })).not.toBeInTheDocument()

    rerender(
      <DiaryFiltersBar filtri={{ ...FILTRI_VUOTI, tipo: 'anime' }} onChange={onChange} years={[]} generi={[]} />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Azzera filtri' }))
    expect(onChange).toHaveBeenLastCalledWith(FILTRI_VUOTI)
  })
})
