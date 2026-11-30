import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GrigliaVideoteca } from './GrigliaVideoteca'
import { custodia } from '../lib/negozioProva'
import { vocePerGriglia } from '../lib/grigliaVideoteca'

// La parete di locandine: una per titolo, col nome per chi legge lo schermo,
// la qualità e le stagioni nei bollini; il clic passa la custodia.

describe('GrigliaVideoteca', () => {
  it('una locandina per titolo, che dice cosa farà; il clic passa la custodia', async () => {
    const alien = custodia('Alien', { anno: '1979' }, { file: 'Alien.1979.2160p.mp4' })
    const tlk = custodia('The Last Kingdom', { tipo: 'serie', anno: '2015', dischi: [custodia('S1').disco, custodia('S2').disco] }, { episodio: 'S2E3', stato: 'riprendi' })
    const onApri = vi.fn()
    render(<GrigliaVideoteca voci={[vocePerGriglia(alien), vocePerGriglia(tlk, { episodi: [{ visto: true }, { visto: false }] })]} onApri={onApri} />)
    const parete = screen.getByRole('list', { name: 'Locandine della videoteca' })
    expect(within(parete).getAllByRole('listitem')).toHaveLength(2)
    const serie = screen.getByRole('button', { name: 'The Last Kingdom (2015) · Continua S2E3' })
    expect(serie).toHaveTextContent('2 stagioni')
    expect(screen.getByRole('button', { name: 'Alien (1979)' })).toHaveTextContent('4K')
    await userEvent.click(serie)
    expect(onApri).toHaveBeenCalledWith(tlk)
  })
})
