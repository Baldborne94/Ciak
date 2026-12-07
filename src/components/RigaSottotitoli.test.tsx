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

  it('lo spostamento si scrive: toccato il valore, «-30» e Invio', () => {
    const onImposta = vi.fn()
    render(<RigaSottotitoli {...base} scelto={0} sincronia={{ spostamento: -0.5, onSposta: () => {}, onImposta }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Spostamento dei sottotitoli: prima di 0,50 s. Scrivilo' }))
    const campo = screen.getByRole('textbox', { name: /Spostamento dei sottotitoli in secondi/ })
    // Parte da ciò che c'è, già selezionato.
    expect(campo).toHaveValue('−0,5')
    fireEvent.change(campo, { target: { value: '-30' } })
    fireEvent.keyDown(campo, { key: 'Enter' })
    expect(onImposta).toHaveBeenCalledWith(-30)
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('un testo che non è un numero si dice, e non tocca la sincronia; Esc lascia com’era', () => {
    const onImposta = vi.fn()
    render(<RigaSottotitoli {...base} scelto={0} sincronia={{ spostamento: 0, onSposta: () => {}, onImposta }} />)
    fireEvent.click(screen.getByRole('button', { name: /Scrivilo$/ }))
    const campo = screen.getByRole('textbox', { name: /Spostamento dei sottotitoli/ })
    fireEvent.change(campo, { target: { value: 'trenta' } })
    expect(campo).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText(/Scrivi un numero di secondi/)).toBeInTheDocument()
    fireEvent.keyDown(campo, { key: 'Enter' })
    expect(onImposta).not.toHaveBeenCalled()
    // Anche con un numero scritto, Esc lo lascia com'era.
    fireEvent.change(campo, { target: { value: '12' } })
    fireEvent.keyDown(campo, { key: 'Escape' })
    fireEvent.blur(campo)
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(onImposta).not.toHaveBeenCalled()
  })

  it('in sincrono non c’è niente da rimettere; coi sottotitoli spenti niente da regolare', () => {
    const { rerender } = render(<RigaSottotitoli {...base} scelto={0} sincronia={{ spostamento: 0, onSposta: () => {} }} />)
    expect(screen.queryByRole('button', { name: 'Rimetti in sincrono' })).not.toBeInTheDocument()
    rerender(<RigaSottotitoli {...base} scelto={-1} sincronia={null} />)
    expect(screen.queryByRole('button', { name: /Sottotitoli prima/ })).not.toBeInTheDocument()
  })

  it('uscire dal campo applica ciò che c’è scritto', () => {
    const onImposta = vi.fn()
    render(<RigaSottotitoli {...base} scelto={0} sincronia={{ spostamento: 0, onSposta: () => {}, onImposta }} />)
    fireEvent.click(screen.getByRole('button', { name: /Scrivilo$/ }))
    const campo = screen.getByRole('textbox')
    fireEvent.change(campo, { target: { value: 'prima 2,5' } })
    fireEvent.blur(campo)
    expect(onImposta).toHaveBeenCalledWith(-2.5)
  })
})
