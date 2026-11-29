import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Negozio3D from './Negozio3D'
import CopertinaCustodia from './CopertinaCustodia'
import { arredaSala, disponiNegozio } from '../lib/negozio'
import { custodia } from '../lib/negozioProva'
import type { Arredo } from '../lib/negozioArredo'

// L'arredamento nella sala: l'insegna col nome, l'espositore dei consigliati
// (custodie vere, che si prendono), i quadri. E la copertina a mosaico dei
// cofanetti senza un'immagine loro.

const preferito = custodia('Shining', { poster: '/shining.jpg', anno: '1980' })
const arredo: Arredo = {
  proprietario: 'Baldborne',
  persona: { label: 'Anima del Brivido', tagline: 'Vivi per la tensione, il buio e i brividi.', emoji: '👻' },
  consigliati: [preferito, custodia('Zombi')],
  quadri: [
    { titolo: 'Alien', poster: '/alien.jpg' },
    { titolo: 'La cosa', poster: '/cosa.jpg' },
  ],
}

function entra(a: Arredo | null = arredo) {
  const onScegli = vi.fn()
  const pianta = arredaSala(disponiNegozio([{ nome: 'Film', scaffali: [{ nome: 'Horror', custodie: [custodia('Alien')] }] }]), {
    consigliati: a?.consigliati.length ?? 0,
    quadri: a?.quadri.length ?? 0,
  })
  const esito = render(<Negozio3D pianta={pianta} ingresso="genere" destinazione={null} inPausa={false} onScegli={onScegli} arredo={a} />)
  return { onScegli, ...esito }
}

describe('ArrediNegozio', () => {
  it('l’espositore all’ingresso porta il tuo nome e il tuo profilo, e le sue custodie si prendono', async () => {
    const { onScegli } = entra()
    const espositore = screen.getByRole('region', { name: 'I consigliati di Baldborne' })
    expect(within(espositore).getByRole('heading', { name: '★ I consigliati di Baldborne ★' })).toBeInTheDocument()
    expect(espositore).toHaveTextContent('Vivi per la tensione, il buio e i brividi.')
    await userEvent.click(within(espositore).getByRole('button', { name: 'Shining (1980)' }))
    expect(onScegli).toHaveBeenCalledWith(preferito)
  })

  it('l’insegna in fondo dice di chi è il negozio, e i quadri appendono i preferiti', () => {
    const { container } = entra()
    expect(container).toHaveTextContent('di Baldborne')
    expect(container).toHaveTextContent('👻 Anima del Brivido')
    expect(container).toHaveTextContent('Benvenuto, Baldborne')
    const quadri = [...container.querySelectorAll('figure img')].map((i) => i.getAttribute('src'))
    expect(quadri).toEqual([expect.stringContaining('/alien.jpg'), expect.stringContaining('/cosa.jpg')])
  })

  it('senza nickname l’espositore è «del negozio», e senza arredo la sala è nuda ma c’è', () => {
    entra({ ...arredo, proprietario: null })
    expect(screen.getByRole('region', { name: 'I consigliati del negozio' })).toBeInTheDocument()
  })

  it('senza arredo niente espositore né quadri, e gli scaffali ci sono', () => {
    const { container } = entra(null)
    expect(screen.queryByRole('region', { name: /consigliati/ })).toBeNull()
    expect(container.querySelectorAll('figure')).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Alien' })).toBeInTheDocument()
  })
})

describe('CopertinaCustodia', () => {
  it('un cofanetto senza immagine sua mostra il mosaico dei film, col nome della collezione', () => {
    render(<CopertinaCustodia custodia={custodia('Studio Ghibli', { tipo: 'cofanetto', poster: '/g1.jpg', mosaico: ['/g1.jpg', '/g2.jpg', '/g3.jpg'] })} misura="w185" />)
    const mosaico = screen.getByTestId('mosaico')
    expect([...mosaico.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual([
      expect.stringContaining('/g1.jpg'),
      expect.stringContaining('/g2.jpg'),
      expect.stringContaining('/g3.jpg'),
    ])
    expect(mosaico).toHaveTextContent('Studio Ghibli')
  })

  it('con la sua immagine, o con un film solo, la locandina; senza niente, il titolo', () => {
    const { rerender, container } = render(<CopertinaCustodia custodia={custodia('Alien Collection', { tipo: 'cofanetto', poster: '/saga.jpg' })} misura="w185" />)
    expect(container.querySelector('img')?.getAttribute('src')).toContain('/saga.jpg')
    expect(screen.queryByTestId('mosaico')).toBeNull()
    rerender(<CopertinaCustodia custodia={custodia('Fatta a mano', { tipo: 'cofanetto', copertina: 'https://esempio.it/c.jpg', mosaico: undefined })} misura="w185" />)
    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://esempio.it/c.jpg')
    rerender(<CopertinaCustodia custodia={custodia('Senza niente')} misura="w185" />)
    expect(container).toHaveTextContent('Senza niente')
  })
})
