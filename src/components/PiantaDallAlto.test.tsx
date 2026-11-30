import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PiantaDallAlto from './PiantaDallAlto'
import { arredaSala, disponiNegozio } from '../lib/negozio'
import { conSalaCinema } from '../lib/salaCinema'
import { custodia } from '../lib/negozioProva'

// La pianta vista dall'alto: ogni reparto è un pulsante che porta lì, e si
// vede dove si è.

const pianta = arredaSala(
  conSalaCinema(
    disponiNegozio([
      { nome: 'Film', scaffali: [{ nome: 'Horror', custodie: [custodia('Alien')] }, { nome: 'Western', custodie: [custodia('Django')] }] },
      { nome: 'Serie TV', scaffali: [{ nome: 'Horror', custodie: [custodia('Chucky', { tipo: 'serie' })] }] },
    ]),
  ),
  { consigliati: 2, quadri: 0, inCorso: 1 },
)

describe('PiantaDallAlto', () => {
  it('ogni reparto, di ogni corsia, porta lì', async () => {
    const onVai = vi.fn()
    render(<PiantaDallAlto pianta={pianta} qui={null} onVai={onVai} />)
    for (const nome of ['Vai a Film › Horror', 'Vai a Film › Western', 'Vai a Serie TV › Horror']) expect(screen.getByRole('button', { name: nome })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Vai a Serie TV › Horror' }))
    expect(onVai).toHaveBeenCalledWith('Serie TV', 'Horror')
  })

  it('dice dove sei, girato dove guardi; senza saperlo non lo inventa', () => {
    const { unmount } = render(<PiantaDallAlto pianta={pianta} qui={{ x: 0, z: 0, direzione: Math.PI / 2, inclinazione: 0 }} onVai={() => {}} />)
    expect(screen.getByRole('img', { name: 'Sei qui' }).style.transform).toContain('rotate(1.5707963267948966rad)')
    unmount()
    render(<PiantaDallAlto pianta={pianta} qui={null} onVai={() => {}} />)
    expect(screen.queryByRole('img', { name: 'Sei qui' })).toBeNull()
  })

  it('l’indice dice i reparti di ogni corsia e i moduli dove stanno; sulla mappa solo i numeri', () => {
    render(<PiantaDallAlto pianta={pianta} qui={null} onVai={() => {}} />)
    const indice = screen.getByRole('navigation', { name: 'Reparti' })
    const film = within(indice).getByRole('region', { name: 'Film' })
    expect(within(film).getAllByRole('button').map((b) => b.textContent)).toEqual(['Horror1', 'Western1'])
    expect(within(indice).getByRole('region', { name: 'Serie TV' })).toHaveTextContent('Horror2')
    // Sulla mappa un numero per modulo, che dice cosa c'è.
    expect(screen.getByRole('button', { name: 'Modulo 1: Film, Horror, Western' })).toHaveTextContent('1')
    expect(screen.getByRole('button', { name: 'Modulo 2: Serie TV, Horror' })).toBeInTheDocument()
  })

  it('passando su un reparto dell’indice i suoi moduli si accendono; un numero toccato porta lì', async () => {
    const onVai = vi.fn()
    render(<PiantaDallAlto pianta={pianta} qui={null} onVai={onVai} />)
    await userEvent.hover(screen.getByRole('button', { name: 'Vai a Serie TV › Horror' }))
    expect(screen.getByRole('button', { name: /^Modulo 2/ }).className).toContain('ring-2')
    expect(screen.getByRole('button', { name: /^Modulo 1/ }).className).toContain('opacity-40')
    await userEvent.click(screen.getByRole('button', { name: /^Modulo 1/ }))
    expect(onVai).toHaveBeenCalledWith('Film', 'Horror')
  })

  it('un reparto su più moduli li dice di fila', () => {
    const lungo = arredaSala(
      disponiNegozio([{ nome: 'Film', scaffali: [{ nome: 'Horror', custodie: Array.from({ length: 60 }, (_, i) => custodia(`Horror ${String(i).padStart(2, '0')}`)) }] }]),
      { consigliati: 0, quadri: 0, inCorso: 0 },
    )
    render(<PiantaDallAlto pianta={lungo} qui={null} onVai={() => {}} />)
    const n = lungo.moduli.length
    expect(n).toBeGreaterThan(1)
    expect(screen.getByRole('button', { name: 'Vai a Film › Horror' })).toHaveTextContent(`Horror1–${n}`)
  })
})
