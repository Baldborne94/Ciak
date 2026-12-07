import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FilePerGenere from './FilePerGenere'
import { custodia } from '../lib/negozioProva'
import { vocePerGriglia } from '../lib/grigliaVideoteca'

// La videoteca a file per genere: una fila per genere, e da una fila lunga
// si apre il genere intero.

const nomi = new Map([[27, 'Horror'], [35, 'Commedia']])
const horror = Array.from({ length: 30 }, (_, i) => custodia(`Horror ${i + 1}`, { generi: [27] }))
const commedie = ['Amici miei', 'Fantozzi', 'Frankenstein Junior'].map((t) => custodia(t, { generi: [35] }))

describe('FilePerGenere', () => {
  it('una fila per genere, col numero dei titoli; la locandina si apre', async () => {
    const onApri = vi.fn()
    render(<FilePerGenere voci={[...horror, ...commedie].map((c) => vocePerGriglia(c))} nomiGeneri={nomi} onApri={onApri} onTutti={() => {}} />)
    expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['Horror', 'Commedia'])
    const commedia = screen.getByRole('region', { name: 'Commedia' })
    expect(within(commedia).getByRole('heading')).toHaveTextContent('Commedia3')
    await userEvent.click(within(commedia).getByRole('button', { name: 'Fantozzi' }))
    expect(onApri).toHaveBeenCalledWith(commedie[1])
    // Una fila corta non ha «Vedi tutti».
    expect(within(commedia).queryByRole('button', { name: /vedi tutti/ })).toBeNull()
  })

  it('una fila lunga mostra le prime, e «Vedi tutti» apre il genere', async () => {
    const onTutti = vi.fn()
    render(<FilePerGenere voci={horror.map((c) => vocePerGriglia(c))} nomiGeneri={nomi} onApri={() => {}} onTutti={onTutti} />)
    const fila = screen.getByRole('region', { name: 'Horror' })
    expect(within(fila).getAllByRole('listitem')).toHaveLength(25)
    await userEvent.click(within(fila).getByRole('button', { name: 'Horror: vedi tutti i 30 titoli' }))
    expect(onTutti).toHaveBeenCalledWith(27)
  })
})
