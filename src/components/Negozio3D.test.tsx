import { afterEach, describe, it, expect, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Negozio3D from './Negozio3D'
import { davantiA, disponiNegozio, moduloDi, posaIniziale, trasformazioneSala, type Custodia } from '../lib/negozio'
import { custodia as custodiaDiProva } from '../lib/negozioProva'

// La sala: gli scaffali coi loro cartelli e le custodie come pulsanti veri.
// Che in 3D si veda bene lo dice il browser (e2e/negozio.spec.ts); qui ciò
// che deve restare vero comunque sia disegnata: cosa c'è sugli scaffali, che
// una custodia si prende con un clic e non con un trascinamento, e che la
// sala si ferma mentre si ha una custodia in mano.

const custodia = (titolo: string, campi: Partial<Custodia> = {}) => custodiaDiProva(titolo, { anno: '1979', ...campi })

const alien = custodia('Alien', { poster: '/alien.jpg' })
const PIANTA = disponiNegozio([
  {
    nome: 'Film',
    scaffali: [
      { nome: 'Azione', custodie: Array.from({ length: 30 }, (_, i) => custodia(`Azione ${i}`)) },
      { nome: 'Horror', custodie: [alien, custodia('Zombi', { anno: null })] },
    ],
  },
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
    // Azione (cinque ripiani) occupa due moduli: due pezzi di scaffale, un titolo solo.
    expect(screen.getAllByRole('region', { name: 'Reparto Azione' })).toHaveLength(2)
    // Horror sta sul secondo modulo, sotto l'ultimo ripiano di Azione: col suo cartellino.
    expect(within(screen.getByRole('region', { name: 'Reparto Horror' })).getByRole('heading', { name: 'Horror' })).toBeInTheDocument()
  })

  it('sopra ogni corsia il cartello dice la sezione e cosa c’è', () => {
    const pianta = disponiNegozio([
      { nome: 'Film', scaffali: [{ nome: 'Azione', custodie: [custodia('Uno')] }, { nome: 'Horror', custodie: [custodia('Due')] }, { nome: 'Western', custodie: [custodia('Tre')] }] },
      { nome: 'Anime', scaffali: [{ nome: 'Commedia', custodie: [custodia('Quattro')] }] },
    ])
    const { container } = render(<Negozio3D pianta={pianta} ingresso="genere" destinazione={null} inPausa={false} onScegli={() => {}} />)
    // Due facce per cartello: si legge entrando e tornando.
    const cartelli = [...container.querySelectorAll('[aria-hidden="true"]')].map((e) => e.textContent).filter((t) => t === 'Filmda Azione a Western' || t === 'AnimeCommedia')
    expect(cartelli).toEqual(['Filmda Azione a Western', 'Filmda Azione a Western', 'AnimeCommedia', 'AnimeCommedia'])
  })

  it('un reparto lungo dice solo il suo nome: niente lettere sul cartello né fra i titoli', () => {
    // «Horror A–L» e le guide A, B, C sui ripiani: disordine su ogni reparto.
    const titoli = Array.from({ length: 30 }, (_, i) => custodia(`${String.fromCharCode(65 + Math.floor(i / 2))} film ${i}`))
    const pianta = disponiNegozio([{ nome: 'Film', scaffali: [{ nome: 'Horror', custodie: titoli }] }])
    const { container } = render(<Negozio3D pianta={pianta} ingresso="genere" destinazione={null} inPausa={false} onScegli={() => {}} />)
    expect(screen.getByRole('heading', { name: 'Horror' }).parentElement).toHaveTextContent(/^Horror$/)
    expect(container).not.toHaveTextContent('Horror A–')
    expect(container.querySelectorAll('[data-guida]')).toHaveLength(0)
  })

  it('un reparto lungo comincia su un modulo suo, col nome nel cartello grande', () => {
    // Dal NAS: un reparto lungo cominciava in fondo al modulo di un altro.
    const horror = Array.from({ length: 25 }, (_, i) => custodia(`${String.fromCharCode(65 + Math.floor(i / 3))} horror ${i}`))
    const pianta = disponiNegozio([{ nome: 'Film', scaffali: [{ nome: 'Azione', custodie: [custodia('Heat')] }, { nome: 'Horror', custodie: horror }] }])
    render(<Negozio3D pianta={pianta} ingresso="genere" destinazione={null} inPausa={false} onScegli={() => {}} />)
    // Lati da due moduli: Horror non si spezza fra i due lati, e accanto ad
    // Azione resta un modulo vuoto.
    expect(pianta.moduli.map((m) => m.blocchi.map((b) => b.reparto))).toEqual([['Azione'], [], ['Horror'], ['Horror']])
    expect(screen.getByRole('heading', { name: 'Horror' })).toBeInTheDocument()
  })

  it('un cofanetto dice quanti film ha', () => {
    const cofanetto = custodia('Alien Collection', { tipo: 'cofanetto' })
    cofanetto.dischi = [cofanetto.disco, { ...cofanetto.disco, videoId: 'loc-2', titolo: 'Aliens' }]
    const pianta = disponiNegozio([{ nome: 'Film', scaffali: [{ nome: 'Horror', custodie: [cofanetto] }] }])
    render(<Negozio3D pianta={pianta} ingresso="genere" destinazione={null} inPausa={false} onScegli={() => {}} />)
    // Sul cartellino sotto la custodia, non sulla copertina.
    expect(screen.getByRole('button', { name: 'Alien Collection (cofanetto, 2 film)' }).parentElement).toHaveTextContent('2 film')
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
    const horror = moduloDi(PIANTA, 'Film', 'Horror')!
    const { rerender } = entra()
    const allIngresso = sala()
    rerender(<Negozio3D pianta={PIANTA} ingresso="genere" destinazione={{ posa: davantiA(horror), n: 1 }} inPausa={false} onScegli={() => {}} />)
    expect(sala()).not.toBe(allIngresso)
    expect(sala()).toContain(trasformazioneSala(davantiA(horror), 0).replace(/^translateZ\(0px\) /, ''))
  })

  it('cambiando reparto si torna all’ingresso', () => {
    const horror = moduloDi(PIANTA, 'Film', 'Horror')!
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

  it('tenendo premuto un tasto si cammina, e lasciandolo ci si ferma', async () => {
    entra()
    const allIngresso = sala()
    fireEvent.keyDown(window, { code: 'KeyW' })
    await waitFor(() => expect(sala()).not.toBe(allIngresso))
    // Avanti non gira.
    expect(sala()).toContain('rotateY(0rad)')
    fireEvent.keyUp(window, { code: 'KeyW' })
    // Ci si ferma davvero: dopo la frenata la sala non si muove più.
    await new Promise((r) => setTimeout(r, 400))
    const fermi = sala()
    await new Promise((r) => setTimeout(r, 100))
    expect(sala()).toBe(fermi)
  })

  it('ha i comandi a schermo per chi non ha la tastiera', () => {
    entra()
    for (const nome of ['Avanti', 'Indietro', 'Gira a sinistra', 'Gira a destra']) expect(screen.getByRole('button', { name: nome })).toBeInTheDocument()
  })

  it('col dito c’è la levetta: spinta in su si cammina avanti; col mouse non c’è', async () => {
    expect(entra().container.querySelector('[data-testid="levetta"]')).toBeNull()
    cleanup()
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('coarse'), media: q, addEventListener() {}, removeEventListener() {} }))
    try {
      entra()
      expect(screen.getByText(/la levetta per camminare/)).toBeInTheDocument()
      const levetta = screen.getByRole('group', { name: 'Levetta per camminare' })
      levetta.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0, toJSON: () => ({}) })
      const allIngresso = sala()
      puntatore(levetta, 'pointerdown', 50, 50)
      puntatore(levetta, 'pointermove', 50, 0)
      await waitFor(() => expect(sala()).not.toBe(allIngresso))
      expect(sala()).toContain('rotateY(0rad)')
      puntatore(levetta, 'pointerup')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

// ── Lo sguardo col mouse ──────────────────────────────────────────────────────
// jsdom non cattura il puntatore: qui si finge ciò che fa il browser
// (requestPointerLock, pointerLockElement, l'evento di cambio) e si prova ciò
// che è nostro: cosa succede quando il puntatore è catturato.

describe('Negozio3D, sguardo col mouse', () => {
  let catturato: Element | null = null
  const cattura = (el: Element | null) => {
    catturato = el
    document.dispatchEvent(new Event('pointerlockchange'))
  }
  const chiedi = vi.fn(function (this: Element) {
    cattura(this)
    return Promise.resolve()
  })
  const libera = vi.fn(() => cattura(null))
  function fingiIlBrowser() {
    catturato = null
    chiedi.mockClear()
    libera.mockClear()
    Object.defineProperty(HTMLElement.prototype, 'requestPointerLock', { configurable: true, value: chiedi })
    Object.defineProperty(document, 'exitPointerLock', { configurable: true, value: libera })
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => catturato })
  }
  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'requestPointerLock')
    Reflect.deleteProperty(document, 'exitPointerLock')
    Reflect.deleteProperty(document, 'pointerLockElement')
    Reflect.deleteProperty(document, 'elementFromPoint')
  })
  // Ciò che il browser direbbe esserci al centro dello schermo.
  const alCentro = (el: Element | null) => Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => el })
  const muoviMouse = (dx: number, dy: number) => {
    const e = new MouseEvent('mousemove', { bubbles: true })
    Object.defineProperty(e, 'movementX', { value: dx })
    Object.defineProperty(e, 'movementY', { value: dy })
    act(() => void document.dispatchEvent(e))
  }
  // Dal PC del salotto: uno scatto che il mouse non ha fatto girava la sala
  // di colpo. Si scarta (vedi sguardoMouse.ts), e chi può dà i movimenti grezzi.
  it('uno scatto impossibile del mouse non gira la sala; e la cattura chiede i movimenti grezzi', () => {
    fingiIlBrowser()
    entra()
    cliccaNellaSala()
    expect(chiedi).toHaveBeenCalledWith({ unadjustedMovement: true })
    const prima = screen.getByTestId('sala').style.transform
    muoviMouse(900, -400)
    expect(screen.getByTestId('sala').style.transform).toBe(prima)
    muoviMouse(20, 0)
    expect(screen.getByTestId('sala').style.transform).not.toBe(prima)
  })

  const cliccaNellaSala = () => fireEvent.click(screen.getByTestId('sala').parentElement as HTMLElement)

  it('un clic nella sala cattura il puntatore, e lo dice', () => {
    fingiIlBrowser()
    entra()
    expect(screen.getByText('Clicca nella sala per guardarti intorno col mouse')).toBeInTheDocument()
    cliccaNellaSala()
    expect(chiedi).toHaveBeenCalledTimes(1)
    expect(screen.getByText(/Esc libera il mouse/)).toBeInTheDocument()
  })

  it('un clic su una custodia la prende, senza catturare il puntatore', async () => {
    fingiIlBrowser()
    const { onScegli } = entra()
    await userEvent.click(screen.getByRole('button', { name: 'Alien (1979)' }))
    expect(onScegli).toHaveBeenCalledWith(alien)
    expect(chiedi).not.toHaveBeenCalled()
  })

  it('col puntatore catturato il mouse gira lo sguardo: a destra a destra, in su in su', () => {
    fingiIlBrowser()
    entra()
    // Prima di catturarlo il mouse che passa non muove niente.
    muoviMouse(100, 0)
    expect(sala()).toContain('rotateY(0rad)')

    cliccaNellaSala()
    muoviMouse(100, 0)
    expect(sala()).toContain('rotateY(0.22rad)')
    expect(sala()).toContain('rotateX(0rad)')
    muoviMouse(0, -50)
    expect(sala()).toContain('rotateX(0.11rad)')
  })

  it('il clic prende la custodia davanti al mirino, e sotto il mirino c’è il suo titolo', async () => {
    fingiIlBrowser()
    const { onScegli } = entra()
    const alienSulloScaffale = screen.getByRole('button', { name: 'Alien (1979)' })
    cliccaNellaSala()
    // Niente davanti: il clic non prende nulla.
    alCentro(null)
    cliccaNellaSala()
    expect(onScegli).not.toHaveBeenCalled()

    // Girandosi la locandina di Alien finisce al centro.
    alCentro(alienSulloScaffale.querySelector('img'))
    muoviMouse(10, 0)
    await waitFor(() => expect(alienSulloScaffale).toHaveAttribute('data-mirata'))
    expect(screen.getByRole('status')).toHaveTextContent('Alien')
    cliccaNellaSala()
    expect(onScegli).toHaveBeenCalledTimes(1)
    expect(onScegli).toHaveBeenCalledWith(alien)

    // Guardando altrove la custodia non è più mirata.
    alCentro(null)
    muoviMouse(10, 0)
    await waitFor(() => expect(alienSulloScaffale).not.toHaveAttribute('data-mirata'))
  })

  it('presa una custodia il puntatore torna libero; rimessa a posto, lo sguardo riprende', () => {
    fingiIlBrowser()
    const { rerender } = entra()
    cliccaNellaSala()
    const props = { pianta: PIANTA, ingresso: 'genere', destinazione: null, onScegli: () => {} }
    rerender(<Negozio3D {...props} inPausa />)
    expect(libera).toHaveBeenCalledTimes(1)
    // Con la custodia in mano il mouse non gira la sala.
    muoviMouse(100, 0)
    expect(sala()).toContain('rotateY(0rad)')

    rerender(<Negozio3D {...props} inPausa={false} />)
    expect(chiedi).toHaveBeenCalledTimes(2)
  })

  it('chi non aveva catturato il puntatore non se lo ritrova catturato dopo una custodia', () => {
    fingiIlBrowser()
    const { rerender } = entra()
    const props = { pianta: PIANTA, ingresso: 'genere', destinazione: null, onScegli: () => {} }
    rerender(<Negozio3D {...props} inPausa />)
    rerender(<Negozio3D {...props} inPausa={false} />)
    expect(chiedi).not.toHaveBeenCalled()
  })

  it('dove il puntatore non si può catturare resta il trascinamento, senza errori', () => {
    // Nessun requestPointerLock, come su un tablet.
    const { onScegli } = entra()
    cliccaNellaSala()
    const prima = sala()
    const sfondo = screen.getByTestId('sala').parentElement as HTMLElement
    puntatore(sfondo, 'pointerdown', 300, 200)
    puntatore(window, 'pointermove', 200, 200)
    puntatore(window, 'pointerup')
    expect(sala()).not.toBe(prima)
    expect(onScegli).not.toHaveBeenCalled()
  })
})

describe('Negozio3D, gli scaffali che non si vedono', () => {
  it('diventano trasparenti, ma restano pulsanti che si trovano per nome e con Tab', () => {
    // Una videoteca vera disegnata tutta riempiva la memoria grafica: le
    // custodie lampeggiavano e la sala scattava.
    const reparti = Array.from({ length: 12 }, (_, i) => ({ nome: `Genere ${i}`, custodie: Array.from({ length: 24 }, (_, j) => custodia(`Titolo ${i}-${j}`)) }))
    const pianta = disponiNegozio([{ nome: 'Film', scaffali: reparti }])
    const { container } = render(<Negozio3D pianta={pianta} ingresso="genere" destinazione={null} inPausa={false} onScegli={() => {}} />)
    const moduli = [...container.querySelectorAll<HTMLElement>('[data-modulo]')]
    expect(moduli.length).toBe(pianta.moduli.length)
    const spenti = moduli.filter((m) => m.style.opacity === '0')
    expect(spenti.length).toBeGreaterThan(0)
    expect(spenti.length).toBeLessThan(moduli.length)
    // Dentro uno spento le custodie ci sono ancora, per nome.
    const nome = spenti[0].querySelector('button[data-custodia]')?.getAttribute('aria-label') as string
    expect(screen.getByRole('button', { name: nome })).toBeInTheDocument()
  })
})

describe('Negozio3D, gli arredi che non si vedono', () => {
  it('all’ingresso i cartelli delle corsie sono accesi; in fondo a una corsia, alle spalle, diventano trasparenti', () => {
    // Lasciati sempre accesi, all'ingresso gli arredi tenevano un terzo della
    // memoria grafica anche da lontano: su un tablet pezzi di scaffale
    // restavano vuoti.
    const reparti = Array.from({ length: 12 }, (_, i) => ({ nome: `Genere ${i}`, custodie: Array.from({ length: 24 }, (_, j) => custodia(`Titolo ${i}-${j}`)) }))
    const pianta = disponiNegozio([{ nome: 'Film', scaffali: reparti }])
    const cartelli = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('[data-in-vista]')].filter((el) => el.textContent?.includes('Film'))
    const { container, rerender } = render(<Negozio3D pianta={pianta} ingresso="genere" destinazione={null} inPausa={false} onScegli={() => {}} />)
    expect(cartelli(container).length).toBeGreaterThan(0)
    expect(cartelli(container).every((el) => el.style.opacity === '')).toBe(true)
    // Il modulo più in fondo, guardato di fronte: l'ingresso è alle spalle, lontano.
    const fondo = pianta.moduli.reduce((a, b) => (b.z < a.z ? b : a))
    rerender(<Negozio3D pianta={pianta} ingresso="genere" destinazione={{ posa: { ...davantiA(fondo), direzione: 0 }, n: 1 }} inPausa={false} onScegli={() => {}} />)
    expect(cartelli(container).every((el) => el.style.opacity === '0')).toBe(true)
  })

  it('pavimento e soffitto sono disegnati piccoli e ingranditi: in memoria grafica ci stanno per intero', () => {
    const { container } = entra()
    const ingranditi = [...container.querySelectorAll<HTMLElement>('[data-testid="sala"] > div')].filter((el) => /scale\(4\)$/.test(el.style.transform))
    // Il pavimento e il soffitto (almeno).
    expect(ingranditi.length).toBeGreaterThanOrEqual(2)
  })
})
