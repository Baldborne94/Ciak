import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Negozio3D from './Negozio3D'
import { davantiA, disponiNegozio, posaIniziale, trasformazioneSala, type Custodia } from '../lib/negozio'

// La sala: gli scaffali coi loro cartelli e le custodie come pulsanti veri.
// Che in 3D si veda bene lo dice il browser (e2e/negozio.spec.ts); qui ciò
// che deve restare vero comunque sia disegnata: cosa c'è sugli scaffali, che
// una custodia si prende con un clic e non con un trascinamento, e che la
// sala si ferma mentre si ha una custodia in mano.

function custodia(titolo: string, campi: Partial<Custodia> = {}): Custodia {
  return {
    id: titolo,
    titolo,
    anno: '1979',
    generi: [],
    poster: null,
    tipo: 'film',
    categoria: null,
    disco: { videoId: `loc-${titolo}`, file: `${titolo}.mp4`, titoloLettore: titolo, episodio: null, stato: 'nuovo' },
    ...campi,
  }
}

const alien = custodia('Alien', { poster: '/alien.jpg' })
const PIANTA = disponiNegozio([
  { nome: 'Azione', custodie: Array.from({ length: 30 }, (_, i) => custodia(`Azione ${i}`)) },
  { nome: 'Horror', custodie: [alien, custodia('Zombi', { anno: null })] },
])

function entra(props: Partial<Parameters<typeof Negozio3D>[0]> = {}) {
  const onScegli = vi.fn()
  const esito = render(<Negozio3D pianta={PIANTA} ingresso="genere" destinazione={null} inPausa={false} onScegli={onScegli} {...props} />)
  return { onScegli, ...esito }
}

const sala = () => screen.getByTestId('sala').style.transform

// jsdom non ha i PointerEvent con le coordinate: un MouseEvent col nome
// giusto è ciò che il componente legge (il tasto e dove sta il puntatore).
const puntatore = (su: Element | Window, tipo: 'pointerdown' | 'pointermove' | 'pointerup', x = 0, y = 0) =>
  fireEvent(su, new MouseEvent(tipo, { bubbles: true, button: 0, clientX: x, clientY: y }))

describe('Negozio3D', () => {
  it('ogni reparto ha il suo cartello, una volta sola anche se occupa due moduli', () => {
    entra()
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['Azione', 'Horror'])
    // Azione occupa due moduli: due scaffali, un titolo solo.
    expect(screen.getAllByRole('region', { name: 'Reparto Azione' })).toHaveLength(2)
  })

  it('le custodie sono pulsanti col titolo e l’anno, e con un clic si prendono', async () => {
    const { onScegli } = entra()
    const horror = within(screen.getByRole('region', { name: 'Reparto Horror' }))
    // Senza anno, solo il titolo.
    expect(horror.getByRole('button', { name: 'Zombi' })).toBeInTheDocument()
    await userEvent.click(horror.getByRole('button', { name: 'Alien (1979)' }))
    expect(onScegli).toHaveBeenCalledWith(alien)
  })

  it('senza locandina la custodia porta il titolo scritto', () => {
    entra()
    expect(screen.getByRole('button', { name: 'Zombi' })).toHaveTextContent('Zombi')
    expect(screen.getByRole('button', { name: 'Alien (1979)' }).querySelector('img')).toHaveAttribute('src', expect.stringContaining('/alien.jpg'))
  })

  it('si entra dall’ingresso, guardando gli scaffali', () => {
    entra()
    expect(sala()).toContain('rotateY(0rad)')
  })

  it('trascinare gira lo sguardo, e non prende la custodia su cui finisce', () => {
    const { onScegli } = entra()
    const alienSulloScaffale = screen.getByRole('button', { name: 'Alien (1979)' })
    const prima = sala()
    puntatore(alienSulloScaffale, 'pointerdown', 300, 200)
    puntatore(window, 'pointermove', 200, 200)
    puntatore(window, 'pointerup')
    fireEvent.click(alienSulloScaffale)
    expect(sala()).not.toBe(prima)
    expect(sala()).not.toContain('rotateY(0rad)')
    expect(onScegli).not.toHaveBeenCalled()

    // Il clic dopo è di nuovo un clic.
    puntatore(alienSulloScaffale, 'pointerdown', 300, 200)
    puntatore(window, 'pointerup')
    fireEvent.click(alienSulloScaffale)
    expect(onScegli).toHaveBeenCalledWith(alien)
  })

  it('un tremolio della mano resta un clic', () => {
    const { onScegli } = entra()
    const alienSulloScaffale = screen.getByRole('button', { name: 'Alien (1979)' })
    const prima = sala()
    puntatore(alienSulloScaffale, 'pointerdown', 300, 200)
    puntatore(window, 'pointermove', 302, 201)
    puntatore(window, 'pointerup')
    fireEvent.click(alienSulloScaffale)
    expect(sala()).toBe(prima)
    expect(onScegli).toHaveBeenCalledTimes(1)
  })

  it('«Vai al reparto» porta davanti al modulo', () => {
    const horror = PIANTA.moduli.find((m) => m.reparto === 'Horror')!
    const { rerender } = entra()
    const allIngresso = sala()
    rerender(<Negozio3D pianta={PIANTA} ingresso="genere" destinazione={{ posa: davantiA(horror), n: 1 }} inPausa={false} onScegli={() => {}} />)
    expect(sala()).not.toBe(allIngresso)
    expect(sala()).toContain(trasformazioneSala(davantiA(horror), 0).replace(/^translateZ\(0px\) /, ''))
  })

  it('cambiando reparto si torna all’ingresso', () => {
    const horror = PIANTA.moduli.find((m) => m.reparto === 'Horror')!
    const destinazione = { posa: davantiA(horror), n: 1 }
    const { rerender } = entra({ destinazione })
    const davanti = sala()
    rerender(<Negozio3D pianta={PIANTA} ingresso="decennio" destinazione={destinazione} inPausa={false} onScegli={() => {}} />)
    expect(sala()).not.toBe(davanti)
    expect(sala()).toContain(trasformazioneSala(posaIniziale(PIANTA), 0).replace(/^translateZ\(0px\) /, ''))
  })

  it('con una custodia in mano le frecce non muovono la sala né vengono trattenute', () => {
    entra({ inPausa: true })
    const freccia = new KeyboardEvent('keydown', { code: 'ArrowUp', cancelable: true })
    window.dispatchEvent(freccia)
    expect(freccia.defaultPrevented).toBe(false)
  })

  it('camminando le frecce non fanno scorrere la pagina, ma in un campo di testo restano sue', () => {
    entra()
    const freccia = new KeyboardEvent('keydown', { code: 'ArrowUp', cancelable: true })
    window.dispatchEvent(freccia)
    expect(freccia.defaultPrevented).toBe(true)

    const campo = document.createElement('select')
    document.body.append(campo)
    const nelCampo = new KeyboardEvent('keydown', { code: 'ArrowDown', cancelable: true, bubbles: true })
    campo.dispatchEvent(nelCampo)
    expect(nelCampo.defaultPrevented).toBe(false)
    campo.remove()
    // Un tasto che non è della sala resta della pagina.
    const altro = new KeyboardEvent('keydown', { code: 'KeyX', cancelable: true })
    window.dispatchEvent(altro)
    expect(altro.defaultPrevented).toBe(false)
  })

  it('ha i comandi a schermo per chi non ha la tastiera', () => {
    entra()
    for (const nome of ['Avanti', 'Indietro', 'Gira a sinistra', 'Gira a destra']) expect(screen.getByRole('button', { name: nome })).toBeInTheDocument()
  })
})
