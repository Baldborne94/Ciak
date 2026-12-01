import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { CopertinaSulloScaffale } from './ScaffaleNegozio'
import { custodia } from '../lib/negozioProva'

// La custodia sullo scaffale: cosa dice la fascia in alto, prima di prenderla.

const dischi = (n: number) => Array.from({ length: n }, (_, i) => custodia(`S${i + 1}`).disco)

describe('CopertinaSulloScaffale', () => {
  it('una serie con più stagioni dice quante sono, nell’angolo; «Serie» non lo scrive, lo dice la corsia', () => {
    const { unmount } = render(<CopertinaSulloScaffale custodia={custodia('The Last Kingdom', { tipo: 'serie', dischi: dischi(3) })} onScegli={() => {}} />)
    expect(screen.getByRole('button')).toHaveTextContent('3 stagioni')
    expect(screen.getByRole('button')).not.toHaveTextContent(/serie/i)
    unmount()
    // Una stagione sola: niente da scrivere sulla copertina.
    render(<CopertinaSulloScaffale custodia={custodia('Shōgun', { tipo: 'serie' })} onScegli={() => {}} />)
    expect(screen.getByRole('button')).not.toHaveTextContent(/serie|stagion/i)
  })

  it('un cofanetto dice quanti film ha', () => {
    render(<CopertinaSulloScaffale custodia={custodia('Alien', { tipo: 'cofanetto', dischi: dischi(4) })} onScegli={() => {}} />)
    expect(screen.getByRole('button')).toHaveTextContent('4 film')
  })

  it('un film in più parti dice quante parti, e che è un film', () => {
    render(<CopertinaSulloScaffale custodia={custodia('Memories', { tipo: 'cofanetto', parti: true, dischi: dischi(3) })} onScegli={() => {}} />)
    expect(screen.getByRole('button', { name: 'Memories (film in 3 parti)' })).toHaveTextContent('3 parti')
  })

  it('puntata o sotto il mouse si alza senza animazione: un’animazione fa ridisegnare lo scaffale, che lampeggia', () => {
    render(<CopertinaSulloScaffale custodia={custodia('Alien')} onScegli={() => {}} />)
    expect(screen.getByRole('button').className).not.toMatch(/\btransition/)
  })
})
