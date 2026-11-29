import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SottogenereCustodia from './SottogenereCustodia'
import { custodia } from '../lib/negozioProva'

// Il sottogenere nella custodia aperta: cosa dice, e la scelta a mano.

const halloween = custodia('Halloween', { generi: [27], chiavi: ['movie-948'], parole: ['slasher'] })

describe('SottogenereCustodia', () => {
  it('dice da dove viene: dalle parole chiave di TMDB, o scelto da te', () => {
    const { rerender } = render(<SottogenereCustodia custodia={halloween} onSalva={vi.fn()} />)
    expect(screen.getByText(/Sottogenere:/)).toHaveTextContent('Sottogenere: Slasher (dalle parole chiave di TMDB)')
    rerender(<SottogenereCustodia custodia={{ ...halloween, sottogenere: 'Giallo all’italiana' }} onSalva={vi.fn()} />)
    expect(screen.getByText(/Sottogenere:/)).toHaveTextContent('Sottogenere: Giallo all’italiana (scelto da te)')
    rerender(<SottogenereCustodia custodia={{ ...halloween, parole: [] }} onSalva={vi.fn()} />)
    expect(screen.getByText(/Sottogenere:/)).toHaveTextContent('Sottogenere: nessuno')
  })

  it('si sceglie fra quelli del suo genere, e si salva', async () => {
    const onSalva = vi.fn().mockResolvedValue(undefined)
    render(<SottogenereCustodia custodia={halloween} onSalva={onSalva} />)
    await userEvent.click(screen.getByRole('button', { name: '✎ Scegli' }))
    expect(screen.getByRole('button', { name: 'Automatico (Slasher)' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Casa infestata' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(onSalva).toHaveBeenCalledWith('Casa infestata')
    // Salvato, la scelta si chiude.
    expect(screen.queryByRole('button', { name: 'Salva' })).toBeNull()
  })

  it('si scrive a mano, e «Automatico» torna a quello di Ciak', async () => {
    const onSalva = vi.fn().mockResolvedValue(undefined)
    const { rerender } = render(<SottogenereCustodia custodia={halloween} onSalva={onSalva} />)
    await userEvent.click(screen.getByRole('button', { name: '✎ Scegli' }))
    await userEvent.type(screen.getByLabelText('Oppure scrivilo'), 'Giallo all’italiana{Enter}')
    expect(onSalva).toHaveBeenLastCalledWith('Giallo all’italiana')

    rerender(<SottogenereCustodia custodia={{ ...halloween, sottogenere: 'Giallo all’italiana' }} onSalva={onSalva} />)
    await userEvent.click(screen.getByRole('button', { name: '✎ Scegli' }))
    // Quello scritto a mano resta fra le voci, ed è quello scelto.
    expect(screen.getByRole('button', { name: 'Giallo all’italiana' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Automatico (Slasher)' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(onSalva).toHaveBeenLastCalledWith(null)
  })

  it('se il salvataggio non riesce lo dice, e la scelta resta aperta', async () => {
    render(<SottogenereCustodia custodia={halloween} onSalva={vi.fn().mockRejectedValue(new Error('rete giù'))} />)
    await userEvent.click(screen.getByRole('button', { name: '✎ Scegli' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Non sono riuscito a salvarlo: rete giù')
    expect(screen.getByRole('button', { name: 'Salva' })).toBeInTheDocument()
  })

  it('un titolo mai riconosciuto non ha dove salvarlo: niente «Scegli»', () => {
    render(<SottogenereCustodia custodia={custodia('Mai trovato')} onSalva={vi.fn()} />)
    expect(screen.queryByRole('button', { name: '✎ Scegli' })).toBeNull()
  })
})
