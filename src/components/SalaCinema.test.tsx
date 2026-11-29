import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import Negozio3D from './Negozio3D'
import { disponiNegozio } from '../lib/negozio'
import { CINEMA, conSalaCinema } from '../lib/salaCinema'
import { custodia } from '../lib/negozioProva'

// La sala cinema nella cineteca: a riposo e durante la proiezione.

const pianta = conSalaCinema(disponiNegozio([{ nome: 'Film', scaffali: [{ nome: 'Horror', custodie: [custodia('Alien')] }] }]))
const entra = (proiezione: Parameters<typeof Negozio3D>[0]['proiezione'] = null) =>
  render(<Negozio3D pianta={pianta} ingresso="genere" destinazione={null} inPausa={false} onScegli={() => {}} proiezione={proiezione} />)

// Le tende: due piani di velluto ai lati dello schermo; da aperte stanno più in là.
const tende = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('[data-tenda]')]

describe('SalaCinema', () => {
  it('a riposo: la porta dice «Sala cinema», le tende sono chiuse e lo schermo è spento', () => {
    const { container } = entra()
    expect(container).toHaveTextContent('Sala cinema')
    expect(container.querySelector('[data-sala-cinema]')).toHaveTextContent('Sala 1')
    expect(container.querySelector('[data-conto]')).toBeNull()
    expect(tende(container).map((t) => t.dataset.tenda)).toEqual(['chiusa', 'chiusa'])
    // Le poltrone si disegnano a file intere, una per blocco: pochi piani da muovere.
    expect(container.querySelectorAll('[data-fila]')).toHaveLength(CINEMA.file * 2)
    // Tutta scenografia: niente da leggere col lettore di schermo.
    expect(container.querySelector('[data-sala-cinema]')).toHaveAttribute('aria-hidden', 'true')
  })

  it('in proiezione: la porta si accende, il cartellone dice il film, le tende si aprono e parte il conto', () => {
    const chiuse = tende(entra().container).map((t) => t.style.transform)
    const { container } = entra({ fase: 'conto', titolo: 'Alien', numero: 2 })
    expect(container).toHaveTextContent('In proiezione')
    expect(container.querySelector('[data-sala-cinema]')).toHaveTextContent('Stasera in sala')
    expect(container.querySelector('[data-sala-cinema]')).toHaveTextContent('Alien')
    expect(container.querySelector('[data-conto]')).toHaveTextContent('2')
    expect(tende(container).map((t) => t.dataset.tenda)).toEqual(['aperta', 'aperta'])
    expect(tende(container).map((t) => t.style.transform)).not.toEqual(chiuse)
  })

  it('il lettore DVD: spento a riposo, prende il disco nella sua fase, poi resta acceso', () => {
    const lettore = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-lettore-dvd]')!
    const riposo = entra().container
    expect(lettore(riposo).dataset.lettoreDvd).toBe('spento')
    expect(riposo.querySelector('[data-disco]')).toBeNull()
    const carica = entra({ fase: 'disco', titolo: 'Alien', numero: null }).container
    expect(lettore(carica).dataset.lettoreDvd).toBe('carica')
    expect(carica.querySelector('[data-disco]')).not.toBeNull()
    expect(lettore(carica)).toHaveTextContent('LOAD')
    // Dentro, il disco non si vede più: il cassetto è chiuso, la spia verde.
    const acceso = entra({ fase: 'conto', titolo: 'Alien', numero: 3 }).container
    expect(lettore(acceso).dataset.lettoreDvd).toBe('acceso')
    expect(acceso.querySelector('[data-disco]')).toBeNull()
    expect(lettore(acceso)).toHaveTextContent('▶')
  })

  it('in sala la cineteca alle spalle si nasconde: il cammino resta fluido', () => {
    // La regola che nasconde il resto sta in index.css: qui il segno sulla sala.
    const inSala = (container: HTMLElement) => container.querySelector('[data-testid="sala"]')!.hasAttribute('data-in-sala')
    expect(inSala(entra().container)).toBe(false)
    // Nel buio del passaggio c'è ancora: non la si vede sparire.
    expect(inSala(entra({ fase: 'buio', titolo: 'Alien', numero: null }).container)).toBe(false)
    expect(inSala(entra({ fase: 'sala', titolo: 'Alien', numero: null }).container)).toBe(true)
    // La sala cinema resta: è lei che si guarda.
    expect(entra({ fase: 'sala', titolo: 'Alien', numero: null }).container.querySelector('[data-testid="sala"] > [data-sala-cinema]')).not.toBeNull()
  })

  it('sull’etichetta del disco c’è la locandina del film', () => {
    const { container } = entra({ fase: 'disco', titolo: 'Alien', numero: null, cosa: { poster: '/alien.jpg' } })
    expect(container.querySelector('[data-disco] img')).toHaveAttribute('src', expect.stringContaining('/w185/alien.jpg'))
  })

  it('senza sala cinema la parete di fondo è intera, senza porta', () => {
    const { container } = render(<Negozio3D pianta={disponiNegozio([])} ingresso="genere" destinazione={null} inPausa={false} onScegli={() => {}} />)
    expect(container.querySelector('[data-sala-cinema]')).toBeNull()
    expect(container).not.toHaveTextContent('Sala cinema')
  })
})
