import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ScrollRow } from './MediaRow'

describe('ScrollRow', () => {
  it('ogni card ha la sua casella, anche se arrivano in più gruppi', () => {
    // «Riprendi a guardare» passa i film a metà e poi le serie: ogni gruppo
    // finiva intero in una casella, e la fila diventava due colonne.
    render(
      <ScrollRow>
        {['Memories', 'The Secret of Kells'].map((t) => <p key={t}>{t}</p>)}
        {['South Park', 'Samurai Jack'].map((t) => <p key={t}>{t}</p>)}
      </ScrollRow>,
    )
    const caselle = ['Memories', 'The Secret of Kells', 'South Park', 'Samurai Jack'].map((t) => screen.getByText(t).parentElement)
    expect(new Set(caselle).size).toBe(4)
    expect(new Set(caselle.map((c) => c?.parentElement)).size).toBe(1)
  })
})
