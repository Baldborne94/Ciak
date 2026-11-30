import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SezioneSalute from './SezioneSalute'

// Un controllo della salute della videoteca: «✓» se non c'è niente, ma solo a
// controllo finito; l'elenco lungo si apre a richiesta.

const sezione = (voci: string[], attesa?: string) =>
  render(
    <SezioneSalute id="rotti" tono="grave" icona="🧨" titolo="File rotti" spiegazione="Non si aprono." tuttoBene="Nessun file rotto" voci={voci} attesa={attesa} chiave={(v) => v}>
      {(v) => <span>{v}</span>}
    </SezioneSalute>,
  )

describe('SezioneSalute', () => {
  it('senza niente lo dice; mentre controlla non dice ancora «✓»', () => {
    const { unmount } = sezione([])
    expect(screen.getByRole('region', { name: /File rotti/ })).toHaveTextContent('✓ Nessun file rotto')
    unmount()
    sezione([], 'Controllo i file…')
    expect(screen.getByRole('region', { name: /File rotti/ })).toHaveTextContent('Controllo i file…')
    expect(screen.getByRole('region', { name: /File rotti/ })).not.toHaveTextContent('✓')
  })

  it('conta le voci, ne mostra dodici e le altre a richiesta', async () => {
    sezione(Array.from({ length: 15 }, (_, i) => `File ${i + 1}`))
    const regione = screen.getByRole('region', { name: /File rotti/ })
    expect(regione).toHaveTextContent('15')
    expect(screen.getAllByRole('listitem')).toHaveLength(12)
    await userEvent.click(screen.getByRole('button', { name: 'Mostra tutti (15)' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(15)
  })
})
