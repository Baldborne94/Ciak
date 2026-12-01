import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { CopertinaSulloScaffale } from './ScaffaleNegozio'
import { custodia } from '../lib/negozioProva'

// La custodia sullo scaffale: la copertina libera, e sul cartellino sotto
// quante stagioni o quanti film, e se è visto.

const dischi = (n: number) => Array.from({ length: n }, (_, i) => custodia(`S${i + 1}`).disco)

describe('CopertinaSulloScaffale', () => {
  // Dal NAS: «3 stagioni» sulla copertina, su due righe, ne copriva mezza.
  it('una serie con più stagioni lo dice sul cartellino sotto, non sulla copertina; «Serie» non lo scrive, lo dice la corsia', () => {
    const { unmount } = render(<CopertinaSulloScaffale custodia={custodia('The Last Kingdom', { tipo: 'serie', dischi: dischi(3) })} onScegli={() => {}} />)
    expect(screen.getByRole('button')).not.toHaveTextContent('3 stagioni')
    expect(screen.getByText('3 stagioni')).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(/serie/i)
    unmount()
    // Una stagione sola: niente cartellino.
    render(<CopertinaSulloScaffale custodia={custodia('Shōgun', { tipo: 'serie' })} onScegli={() => {}} />)
    expect(document.body).not.toHaveTextContent(/serie|stagion/i)
  })

  it('visto lo dice il cartellino, con la spunta', () => {
    render(<CopertinaSulloScaffale custodia={custodia('Alien', {}, { stato: 'visto' })} onScegli={() => {}} />)
    expect(screen.getByRole('button')).not.toHaveTextContent('✓')
    expect(screen.getByText('✓')).toBeInTheDocument()
  })

  it('un cofanetto dice quanti film ha', () => {
    render(<CopertinaSulloScaffale custodia={custodia('Alien', { tipo: 'cofanetto', dischi: dischi(4) })} onScegli={() => {}} />)
    expect(screen.getByText('4 film')).toBeInTheDocument()
  })

  it('un film in più parti dice quante parti, e che è un film', () => {
    render(<CopertinaSulloScaffale custodia={custodia('Memories', { tipo: 'cofanetto', parti: true, dischi: dischi(3) })} onScegli={() => {}} />)
    expect(screen.getByRole('button', { name: 'Memories (film in 3 parti)' })).toBeInTheDocument()
    expect(screen.getByText('3 parti')).toBeInTheDocument()
  })

  it('puntata o sotto il mouse si alza senza animazione: un’animazione fa ridisegnare lo scaffale, che lampeggia', () => {
    render(<CopertinaSulloScaffale custodia={custodia('Alien')} onScegli={() => {}} />)
    expect(screen.getByRole('button').className).not.toMatch(/\btransition/)
  })
})
