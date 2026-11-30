import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BarraFiltriTitoli from './BarraFiltriTitoli'
import type { FiltriTitoli } from '../lib/filtriRicerca'

const nessuno: FiltriTitoli = { kind: 'all', minRating: 0, year: '', lang: '' }

describe('BarraFiltriTitoli', () => {
  it('a campo vuoto c è solo il Tipo, e sceglierlo lo comunica', async () => {
    const onFiltri = vi.fn()
    render(<BarraFiltriTitoli filtri={nessuno} sortBy="relevance" affinamenti={false} onFiltri={onFiltri} onSort={vi.fn()} />)
    expect(screen.queryByLabelText('Filtra per anno')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Ordina i risultati')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '⛩️ Anime' }))
    expect(onFiltri).toHaveBeenCalledWith({ kind: 'anime' })
  })

  it('con gli affinamenti «Azzera» compare solo se qualcosa è cambiato', () => {
    const { rerender } = render(
      <BarraFiltriTitoli filtri={nessuno} sortBy="relevance" affinamenti onFiltri={vi.fn()} onSort={vi.fn()} />,
    )
    expect(screen.getByLabelText('Filtra per lingua')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '✕ Azzera' })).not.toBeInTheDocument()
    rerender(<BarraFiltriTitoli filtri={nessuno} sortBy="date_desc" affinamenti onFiltri={vi.fn()} onSort={vi.fn()} />)
    expect(screen.getByRole('button', { name: '✕ Azzera' })).toBeInTheDocument()
  })

  it('«Azzera» toglie voto, anno, lingua e ordine ma lascia il Tipo', async () => {
    const onFiltri = vi.fn()
    const onSort = vi.fn()
    render(
      <BarraFiltriTitoli
        filtri={{ kind: 'tv', minRating: 7, year: '2020', lang: 'it' }}
        sortBy="rating_desc"
        affinamenti
        onFiltri={onFiltri}
        onSort={onSort}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: '✕ Azzera' }))
    expect(onFiltri).toHaveBeenCalledWith({ minRating: 0, year: '', lang: '' })
    expect(onSort).toHaveBeenCalledWith('relevance')
  })

  it('cambiare l anno e l ordine li comunica', async () => {
    const onFiltri = vi.fn()
    const onSort = vi.fn()
    render(<BarraFiltriTitoli filtri={nessuno} sortBy="relevance" affinamenti onFiltri={onFiltri} onSort={onSort} />)
    const anno = screen.getByLabelText('Filtra per anno') as HTMLSelectElement
    await userEvent.selectOptions(anno, anno.options[1].value)
    expect(onFiltri).toHaveBeenCalledWith({ year: anno.options[1].value })
    await userEvent.selectOptions(screen.getByLabelText('Ordina i risultati'), 'Più recenti')
    expect(onSort).toHaveBeenCalledWith('date_desc')
  })
})
