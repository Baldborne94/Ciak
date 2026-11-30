import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import StatsNelTempo from './StatsNelTempo'
import type { StatsTempo } from '../lib/statsTempo'

const vuoto: StatsTempo = {
  fila: { record: null, attuale: null },
  confronto: null,
  scoperte: { anno: 2026, registi: [], attori: [] },
  ultimamente: null,
}

const pieno: StatsTempo = {
  fila: {
    record: { giorni: 6, dal: '2026-03-03', al: '2026-03-08' },
    attuale: { giorni: 2, dal: '2026-06-14', al: '2026-06-15' },
  },
  confronto: {
    finoAl: '06-15',
    quest: { anno: 2026, visioni: 30, episodi: 0, ore: 50, votoMedio: 3.5 },
    prima: { anno: 2025, visioni: 18, episodi: 0, ore: 40, votoMedio: 3.8 },
  },
  scoperte: { anno: 2026, registi: [{ name: 'Céline Sciamma', count: 3 }], attori: [] },
  ultimamente: { titoliRecenti: 12, su: [{ genere: 'Horror', quotaRecente: 0.5, quotaSolita: 0.1 }], giu: [] },
}

describe('StatsNelTempo', () => {
  it('senza niente da dire non mostra riquadri vuoti', () => {
    render(<StatsNelTempo tempo={vuoto} />)
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it('i giorni di fila: quella in corso e il record con le sue date', () => {
    render(<StatsNelTempo tempo={pieno} />)
    const fila = screen.getByRole('region', { name: '🔥 I giorni di fila' })
    expect(within(fila).getByText('2')).toBeInTheDocument()
    expect(within(fila).getByText('6')).toBeInTheDocument()
    expect(fila).toHaveTextContent('Il record: 6 giorni, dal 3 all’8 marzo 2026')
  })

  it('il confronto con l’anno prima dice le differenze a parole', () => {
    render(<StatsNelTempo tempo={pieno} />)
    const c = screen.getByRole('region', { name: "⚖️ Rispetto all'anno prima" })
    expect(c).toHaveTextContent('al 15 giugno')
    const diff = within(c).getByRole('list', { name: 'Differenze' })
    expect(within(diff).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '+12 visioni',
      '+10 ore',
      'voto medio più basso di 0,3',
    ])
    expect(within(c).getByRole('row', { name: /Voto medio/ })).toHaveTextContent('3,83,5')
  })

  it('scoperte e generi in salita', () => {
    render(<StatsNelTempo tempo={pieno} />)
    expect(screen.getByRole('region', { name: '✨ Scoperte' })).toHaveTextContent('Céline Sciamma3 titoli')
    const u = screen.getByRole('region', { name: '📈 Ultimamente' })
    expect(u).toHaveTextContent('Ultimamente guardi più horror del solito')
    expect(u).toHaveTextContent('50% dei titoli recenti, di solito il 10%')
  })

  it('con abbastanza titoli recenti ma nessuno scarto lo dice, invece di tacere', () => {
    render(<StatsNelTempo tempo={{ ...vuoto, ultimamente: { titoliRecenti: 8, su: [], giu: [] } }} />)
    expect(screen.getByRole('region', { name: '📈 Ultimamente' })).toHaveTextContent('nessuno si stacca dal solito')
  })

  it('una fila ferma lo dice', () => {
    render(<StatsNelTempo tempo={{ ...vuoto, fila: { record: { giorni: 1, dal: '2026-01-05', al: '2026-01-05' }, attuale: null } }} />)
    expect(screen.getByRole('region', { name: '🔥 I giorni di fila' })).toHaveTextContent('Il record: 1 giorno, il 5 gennaio 2026. Ora la fila è ferma')
  })
})
