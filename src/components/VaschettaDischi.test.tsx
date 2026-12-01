import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import VaschettaDischi, { type PostoDisco } from './VaschettaDischi'

// La vaschetta della custodia: un posto per disco. Si disegna due volte (sul
// coperchio, solo da guardare, e sopra coi pulsanti): la copia da guardare non
// deve offrire niente da premere né da leggere due volte.

const posto = (n: number, campi: Partial<PostoDisco> = {}): PostoDisco => ({
  chiave: `d${n}`,
  ordine: n,
  sopra: `Disco ${n}`,
  scritta: `Film ${n}`,
  sotto: null,
  poster: null,
  etichetta: `Scegli il disco «Film ${n}»`,
  suggerimento: `Film ${n}`,
  ...campi,
})

describe('VaschettaDischi', () => {
  it('un pulsante per disco, col suo nome; un film che manca è un posto vuoto, non un pulsante', async () => {
    const onClick = vi.fn()
    render(<VaschettaDischi L={400} posti={[posto(1, { onClick }), posto(2, { daVedere: true }), posto(3, { manca: true, etichetta: 'Manca: Film 3' })]} />)
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Scegli il disco «Film 1»', 'Scegli il disco «Film 2»'])
    expect(screen.getByRole('img', { name: 'Manca: Film 3' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Scegli il disco «Film 2»' })).toHaveAttribute('data-da-vedere')
    await userEvent.click(screen.getByRole('button', { name: 'Scegli il disco «Film 1»' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('a custodia chiusa i dischi non si premono', async () => {
    const onClick = vi.fn()
    render(<VaschettaDischi L={400} posti={[posto(1, { onClick })]} attiva={false} />)
    await userEvent.click(screen.getByRole('button', { name: 'Scegli il disco «Film 1»' }))
    expect(onClick).not.toHaveBeenCalled()
  })

  it('la copia disegnata sul coperchio non ha niente da premere, e le scritte non stanno nel testo', () => {
    const { container } = render(<VaschettaDischi L={400} posti={[posto(1), posto(2, { manca: true, etichetta: 'Manca: Film 2' })]} inerte />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('img')).toBeNull()
    // Le scritte le fa il CSS: cercando «Film 1» nella custodia non lo si trova quattro volte.
    expect(container).toHaveTextContent('')
    expect(container.querySelectorAll('button')).toHaveLength(0)
  })

  // Dal NAS: con le sette stagioni di Veep la prima fila finiva tagliata in alto.
  it('sette dischi stanno su tre colonne', () => {
    render(<VaschettaDischi L={560} posti={[1, 2, 3, 4, 5, 6, 7].map((n) => posto(n))} />)
    const disco = screen.getByRole('button', { name: 'Scegli il disco «Film 1»' })
    const griglia = disco.parentElement?.parentElement?.parentElement as HTMLElement
    const larghezza = parseFloat(griglia.style.width)
    const incavo = parseFloat((disco.parentElement?.parentElement as HTMLElement).style.width)
    expect(Math.floor((larghezza + 1) / incavo)).toBe(3)
  })

  it('i segni del disco scelto e di quello visto', () => {
    render(<VaschettaDischi L={400} posti={[posto(1, { scelto: true }), posto(2, { visto: true })]} />)
    expect(screen.getByRole('button', { name: 'Scegli il disco «Film 1»' })).toHaveTextContent('▶')
    expect(screen.getByRole('button', { name: 'Scegli il disco «Film 2»' })).toHaveTextContent('✓')
  })
})
