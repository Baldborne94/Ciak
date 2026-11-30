import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import RiepilogoSalute from './RiepilogoSalute'

// Il riepilogo: un riquadro per controllo, che porta alla sua sezione e dice
// quanti ne ha trovati, «tutto a posto», o che sta ancora controllando.

describe('RiepilogoSalute', () => {
  it('dice per ogni controllo quanti, o che va bene, e porta alla sezione', () => {
    render(
      <RiepilogoSalute
        voci={[
          { id: 'salute-rotti', icona: '🧨', titolo: 'File rotti', quanti: 2, tono: 'grave' },
          { id: 'salute-doppioni', icona: '👯', titolo: 'Doppioni', quanti: 0, tono: 'avviso' },
          { id: 'salute-sottotitoli', icona: '💬', titolo: 'Senza italiano', quanti: 0, tono: 'avviso', inAttesa: true },
          { id: 'salute-spazio', icona: '💾', titolo: 'Fare spazio', quanti: 3, tono: 'occasione', nota: '12 GB' },
        ]}
      />,
    )
    expect(screen.getByRole('link', { name: 'File rotti: 2' })).toHaveAttribute('href', '#salute-rotti')
    expect(screen.getByRole('link', { name: 'Doppioni: tutto a posto' })).toHaveTextContent('✓')
    // Mentre controlla, niente «✓» prima del tempo.
    expect(screen.getByRole('link', { name: 'Senza italiano: controllo in corso' })).not.toHaveTextContent('✓')
    expect(screen.getByRole('link', { name: 'Fare spazio: 3' })).toHaveTextContent('12 GB')
  })
})
