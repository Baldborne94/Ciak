import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import RigaSottotitoli from './RigaSottotitoli'

// Sotto il lettore: con un sottotitolo in vista, la sincronia si regola a mano.

const base = { testo: 'Inglese · dal file', nomi: ['Inglese'], chiavi: ['blob:a'], onScegli: () => {}, altri: [], onProvaAltro: () => {} }

describe('RigaSottotitoli', () => {
  it('coi sottotitoli accesi: prima, dopo, e quanto sono spostati', () => {
    const onSposta = vi.fn()
    render(<RigaSottotitoli {...base} scelto={0} sincronia={{ spostamento: 0.5, onSposta }} />)
    expect(screen.getByText(/dopo di 0,50 s/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Sottotitoli prima/ }))
    fireEvent.click(screen.getByRole('button', { name: /Sottotitoli dopo/ }))
    expect(onSposta.mock.calls).toEqual([[-1], [1]])
    // Spostati, si possono rimettere come erano.
    fireEvent.click(screen.getByRole('button', { name: 'Rimetti in sincrono' }))
    expect(onSposta).toHaveBeenLastCalledWith(null)
  })

  it('in sincrono non c’è niente da rimettere; coi sottotitoli spenti niente da regolare', () => {
    const { rerender } = render(<RigaSottotitoli {...base} scelto={0} sincronia={{ spostamento: 0, onSposta: () => {} }} />)
    expect(screen.queryByRole('button', { name: 'Rimetti in sincrono' })).not.toBeInTheDocument()
    rerender(<RigaSottotitoli {...base} scelto={-1} sincronia={null} />)
    expect(screen.queryByRole('button', { name: /Sottotitoli prima/ })).not.toBeInTheDocument()
  })
})
