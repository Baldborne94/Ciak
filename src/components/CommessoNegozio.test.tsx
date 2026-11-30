import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CommessoNegozio from './CommessoNegozio'
import { custodia } from '../lib/negozioProva'

// Il commesso: si sceglie tempo e voglia, propone tre titoli col loro perché,
// «Portamela» porge la custodia.

const nomiGeneri = new Map([
  [27, 'Horror'],
  [35, 'Commedia'],
])
const scaffali = [
  custodia('La cosa', { generi: [27], durata: 109 }),
  custodia('Una commedia', { generi: [35], durata: 95 }),
  custodia('Halloween', { generi: [27], durata: 91 }),
  custodia('Suspiria', { generi: [27], durata: 98 }),
  custodia('Lunghissimo', { generi: [27], durata: 200 }),
]

beforeEach(() => localStorage.clear())

describe('CommessoNegozio', () => {
  it('propone tre titoli che stanno nel tempo scelto, col loro perché, e ne porge uno', async () => {
    const onPrendi = vi.fn()
    render(<CommessoNegozio custodie={scaffali} titoli={[]} nomiGeneri={nomiGeneri} onPrendi={onPrendi} />)
    // Di partenza due ore: il lunghissimo no.
    const proposte = screen.getByRole('list', { name: 'Le proposte del commesso' })
    expect(within(proposte).getAllByRole('listitem')).toHaveLength(3)
    expect(proposte).not.toHaveTextContent('Lunghissimo')
    expect(proposte).toHaveTextContent(/Dura 1 h/)
    await userEvent.click(within(proposte).getAllByRole('button', { name: /^Portami/ })[0])
    expect(onPrendi).toHaveBeenCalledTimes(1)
    // Le altre a richiesta.
    await userEvent.click(screen.getByRole('button', { name: '↻ Altre proposte' }))
    expect(screen.getByRole('list', { name: 'Le proposte del commesso' })).toBeInTheDocument()
  })

  it('con poco tempo lo dice, invece di proporre ciò che non ci sta; la voglia sceglie il genere', async () => {
    render(<CommessoNegozio custodie={scaffali} titoli={[]} nomiGeneri={nomiGeneri} onPrendi={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mezz’ora' }))
    expect(screen.getByRole('status')).toHaveTextContent('non ne trovo che stiano in mezz’ora')
    await userEvent.click(screen.getByRole('button', { name: 'Due ore' }))
    await userEvent.click(screen.getByRole('button', { name: '😄 Ridere' }))
    const proposte = screen.getByRole('list', { name: 'Le proposte del commesso' })
    expect(within(proposte).getAllByRole('listitem')).toHaveLength(1)
    expect(proposte).toHaveTextContent('Una commedia')
  })

  it('la maratona propone più episodi di fila che stanno nel tempo, e dice quanti', async () => {
    const serie = custodia('Shōgun', { tipo: 'serie', generi: [27], durata: 58, rimasti: 8 }, { episodio: 'S1E3' })
    render(<CommessoNegozio custodie={[...scaffali, serie]} titoli={[]} nomiGeneri={nomiGeneri} onPrendi={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Due ore e mezza' }))
    await userEvent.click(screen.getByRole('button', { name: '🍿 Maratona' }))
    const proposte = screen.getByRole('list', { name: 'Le proposte del commesso' })
    expect(within(proposte).getAllByRole('listitem')).toHaveLength(1)
    expect(proposte).toHaveTextContent('Maratona: 2 episodi, da S1E3 · 1 h 56 min')
    // In mezz'ora nessuna maratona: lo dice.
    await userEvent.click(screen.getByRole('button', { name: 'Mezz’ora' }))
    expect(screen.getByRole('status')).toHaveTextContent('Per una maratona servono almeno due episodi')
  })
})

