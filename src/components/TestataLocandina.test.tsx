import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import TestataLocandina from './TestataLocandina'
import type { ColoriLocandina } from '../lib/coloriLocandina'

const useColoriLocandina = vi.fn<(url: string | null) => ColoriLocandina | null>()
vi.mock('../lib/useColoriLocandina', () => ({ useColoriLocandina: (url: string | null) => useColoriLocandina(url) }))

beforeEach(() => useColoriLocandina.mockReset())

describe('TestataLocandina', () => {
  it('chiede i colori della copia piccola della locandina, e coi colori dà l’atmosfera', () => {
    useColoriLocandina.mockReturnValue({ sfondo: [[60, 10, 10], [10, 20, 60]], accento: [230, 90, 90] })
    const { container } = render(
      <TestataLocandina posterPath="/alien.jpg">
        <h1>Alien</h1>
      </TestataLocandina>,
    )
    expect(useColoriLocandina).toHaveBeenCalledWith('https://image.tmdb.org/t/p/w185/alien.jpg')
    expect(screen.getByRole('heading', { name: 'Alien' })).toBeInTheDocument()
    const testata = container.firstElementChild as HTMLElement
    expect(testata.style.getPropertyValue('--locandina-1')).toBe('60 10 10')
    expect(testata.style.getPropertyValue('--locandina-2')).toBe('10 20 60')
    expect(testata.style.getPropertyValue('--locandina-accento')).toBe('230 90 90')
  })

  it('senza colori (o senza locandina) resta la testata di sempre', () => {
    useColoriLocandina.mockReturnValue(null)
    const { container } = render(
      <TestataLocandina posterPath={null}>
        <h1>Senza locandina</h1>
      </TestataLocandina>,
    )
    expect(useColoriLocandina).toHaveBeenCalledWith(null)
    expect(screen.getByRole('heading', { name: 'Senza locandina' })).toBeInTheDocument()
    expect((container.firstElementChild as HTMLElement).getAttribute('style')).toBeNull()
  })
})
