import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Negozio3D from './Negozio3D'
import CopertinaCustodia from './CopertinaCustodia'
import { arredaSala, disponiNegozio } from '../lib/negozio'
import { custodia } from '../lib/negozioProva'
import type { Arredo } from '../lib/negozioArredo'
import { stagioneDi } from '../lib/stagioneCineteca'

// L'arredamento nella sala: l'insegna col nome, l'espositore dei consigliati
// (custodie vere, che si prendono), i quadri. E la copertina a mosaico dei
// cofanetti senza un'immagine loro.

const preferito = custodia('Shining', { poster: '/shining.jpg', anno: '1980' })
const arredo: Arredo = {
  proprietario: 'Baldborne',
  tema: { tappeto: 'sigillo' },
  persona: { label: 'Anima del Brivido', tagline: 'Vivi per la tensione, il buio e i brividi.', emoji: '👻' },
  consigliati: [preferito, custodia('Zombi')],
  stagione: null,
  novita: [],
  inCorso: [],
  quadri: [
    { titolo: 'Alien', poster: '/alien.jpg' },
    { titolo: 'La cosa', poster: '/cosa.jpg' },
  ],
}

function entra(a: Arredo | null = arredo) {
  const onScegli = vi.fn()
  const onVai = vi.fn()
  const sezioni = [
    { nome: 'Film', scaffali: [{ nome: 'Horror', custodie: [custodia('Alien')] }, { nome: 'Western', custodie: [custodia('Django')] }] },
    { nome: 'Serie TV', scaffali: [{ nome: 'Horror', custodie: [custodia('Chucky', { tipo: 'serie' })] }] },
  ]
  const pianta = arredaSala(disponiNegozio(sezioni), {
    consigliati: a?.consigliati.length ?? 0,
    novita: a?.novita.length ?? 0,
    inCorso: a?.inCorso.length ?? 0,
    tabellone: true,
    quadri: a?.quadri.length ?? 0,
  })
  const esito = render(<Negozio3D pianta={pianta} ingresso="genere" destinazione={null} inPausa={false} onScegli={onScegli} onVai={onVai} arredo={a} />)
  return { onScegli, onVai, ...esito }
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

  it('in stagione l’espositore all’ingresso è quello della festa, e i neon ne prendono i colori', () => {
    const { container } = entra({ ...arredo, stagione: stagioneDi('2026-10-31') })
    const espositore = screen.getByRole('region', { name: '🎃 Notte di Halloween' })
    expect(espositore).toHaveTextContent('Dolcetto o scherzetto? Scegli tu')
    expect(screen.queryByRole('region', { name: /I consigliati/ })).toBeNull()
    const neon = [...container.querySelectorAll<HTMLElement>('[style*="box-shadow"]')].map((e) => e.style.background)
    expect(neon).toContain('rgb(249, 115, 22)')
  })

  it('gli ultimi arrivi hanno il loro espositore, e le custodie si prendono', async () => {
    const nuovo = custodia('Nope', { aggiunto: '2026-11-28' })
    const { onScegli } = entra({ ...arredo, novita: [nuovo] })
    const novita = screen.getByRole('region', { name: 'Ultimi arrivi' })
    expect(within(novita).getByRole('heading', { name: '★ Ultimi arrivi ★' })).toBeInTheDocument()
    await userEvent.click(within(novita).getByRole('button', { name: 'Nope' }))
    expect(onScegli).toHaveBeenCalledWith(nuovo)
    // Senza novità niente espositore vuoto.
    entra({ ...arredo, novita: [] })
    expect(screen.getAllByRole('region', { name: 'Ultimi arrivi' })).toHaveLength(1)
  })

  it('«Continua a guardare» all’ingresso, coi titoli lasciati a metà, che si prendono', async () => {
    const aMeta = custodia('Shōgun', { tipo: 'serie', inCorso: '2026-11-29' }, { episodio: 'S1E3', stato: 'riprendi' })
    const { onScegli } = entra({ ...arredo, inCorso: [aMeta] })
    const continua = screen.getByRole('region', { name: 'Continua a guardare' })
    expect(continua).toHaveTextContent('Da dove l’avevi lasciato')
    await userEvent.click(within(continua).getByRole('button', { name: /^Shōgun/ }))
    expect(onScegli).toHaveBeenCalledWith(aMeta)
    // Niente in corso, niente espositore vuoto.
    entra(arredo)
    expect(screen.getAllByRole('region', { name: 'Continua a guardare' })).toHaveLength(1)
  })

  it('la pianta del negozio dice corsia per corsia cosa c’è, e una voce porta al reparto', async () => {
    const { onVai } = entra()
    const tabellone = screen.getByRole('region', { name: 'Pianta della cineteca' })
    expect(tabellone).toHaveTextContent('Corsia 1 · Film')
    expect(tabellone).toHaveTextContent('Corsia 2 · Serie TV')
    // Horror c'è in tutte e due: ognuno porta alla sua sezione.
    await userEvent.click(within(tabellone).getByRole('button', { name: 'Vai a Serie TV › Horror' }))
    expect(onVai).toHaveBeenCalledWith('Serie TV', 'Horror')
    expect(within(tabellone).getByRole('button', { name: 'Vai a Film › Western' })).toHaveTextContent('Western')
  })

  it('l’insegna in fondo dice di chi è il negozio, e i quadri appendono i preferiti', () => {
    const { container } = entra()
    expect(container).toHaveTextContent('di Baldborne')
    expect(container).toHaveTextContent('👻 Anima del Brivido')
    expect(container).toHaveTextContent('Benvenuto, Baldborne')
    const quadri = [...container.querySelectorAll('figure img')].map((i) => i.getAttribute('src'))
    expect(quadri).toEqual([expect.stringContaining('/alien.jpg'), expect.stringContaining('/cosa.jpg')])
    // Solo la locandina: il titolo ce l'ha già, una targhetta sotto lo ripeteva.
    for (const quadro of container.querySelectorAll('figure')) expect(quadro).toHaveTextContent(/^$/)
  })

  it('a chi vive di brividi il sigillo all’ingresso; niente oggetti sparsi per la sala', () => {
    const { container } = entra()
    expect(container.querySelector('svg polygon')).not.toBeNull()
    // Teschi, candele, ragnatele e piante appesantivano il disegno: via.
    for (const oggetto of ['💀', '🕸️', '🥀', '🕯️', '🦇']) expect(container).not.toHaveTextContent(oggetto)
  })

  it('per gli altri il tappeto rosso col benvenuto, senza sigillo', () => {
    const { container } = entra({ ...arredo, tema: { tappeto: 'rosso' } })
    expect(container.querySelector('svg polygon')).toBeNull()
    expect(container).toHaveTextContent('Benvenuto, Baldborne')
  })

  it('senza nickname l’espositore è «del negozio», e senza arredo la sala è nuda ma c’è', () => {
    entra({ ...arredo, proprietario: null })
    expect(screen.getByRole('region', { name: 'I consigliati della cineteca' })).toBeInTheDocument()
  })

  it('senza arredo niente espositore né quadri, e gli scaffali ci sono', () => {
    const { container } = entra(null)
    expect(screen.queryByRole('region', { name: /consigliati/ })).toBeNull()
    expect(container.querySelectorAll('figure')).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Alien' })).toBeInTheDocument()
  })
})

describe('CopertinaCustodia', () => {
  it('un cofanetto senza immagine sua mostra il mosaico dei film; il nome della collezione solo in mano', () => {
    const ghibli = custodia('Studio Ghibli', { tipo: 'cofanetto', poster: '/g1.jpg', mosaico: ['/g1.jpg', '/g2.jpg', '/g3.jpg'] })
    const { unmount } = render(<CopertinaCustodia custodia={ghibli} misura="w185" grande />)
    expect(screen.getByTestId('mosaico')).toHaveTextContent('Studio Ghibli')
    unmount()
    // Sullo scaffale la scritta copriva la copertina: lì niente nome.
    render(<CopertinaCustodia custodia={ghibli} misura="w185" />)
    const mosaico = screen.getByTestId('mosaico')
    expect([...mosaico.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual([
      expect.stringContaining('/g1.jpg'),
      expect.stringContaining('/g2.jpg'),
      expect.stringContaining('/g3.jpg'),
    ])
    expect(mosaico).not.toHaveTextContent('Studio Ghibli')
  })

  it('un cofanetto coi loghi degli studi in comune li mostra in alto, con le locandine sotto', () => {
    render(
      <CopertinaCustodia
        custodia={custodia('Disney Pixar', { tipo: 'cofanetto', mosaico: ['/t1.jpg', '/t2.jpg', '/t3.jpg'], loghi: [{ nome: 'Walt Disney Pictures', logo: '/disney.png' }, { nome: 'Pixar', logo: '/pixar.png' }] })}
        misura="w185"
      />,
    )
    const copertina = screen.getByTestId('loghi')
    expect(within(copertina).getByRole('img', { name: 'Walt Disney Pictures' }).getAttribute('src')).toContain('/disney.png')
    expect(within(copertina).getByRole('img', { name: 'Pixar' })).toBeInTheDocument()
    expect(copertina.querySelectorAll('img[alt=""]')).toHaveLength(3)
  })

  // Dal NAS: in mano, la locandina di The Bear perdeva il titolo in fondo.
  it('in mano la locandina si vede intera, con la stessa sfocata ai lati; sullo scaffale la riempie', () => {
    const { container, rerender } = render(<CopertinaCustodia custodia={custodia('The Bear', { poster: '/bear.jpg' })} misura="w500" grande />)
    const intera = container.querySelector('img[data-intera]')
    expect(intera?.className).toContain('object-contain')
    expect(container.querySelectorAll('img')).toHaveLength(2)
    rerender(<CopertinaCustodia custodia={custodia('The Bear', { poster: '/bear.jpg' })} misura="w185" />)
    expect(container.querySelectorAll('img')).toHaveLength(1)
    expect(container.querySelector('img')?.className).toContain('object-cover')
  })

  it('una locandina che non si carica lascia il posto al titolo, non a un buco', () => {
    const { container } = render(<CopertinaCustodia custodia={custodia('Andrej Rublëv', { poster: '/sparita.jpg' })} misura="w185" />)
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')).toBeNull()
    expect(container).toHaveTextContent('Andrej Rublëv')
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
