import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import TornaAllaVideoteca from './TornaAllaVideoteca'
import { dimenticaRitorno, salvaRitorno } from '../lib/viaggioCineteca'

const mostra = () =>
  render(
    <MemoryRouter>
      <TornaAllaVideoteca />
    </MemoryRouter>,
  )

describe('TornaAllaVideoteca', () => {
  afterEach(dimenticaRitorno)

  it("senza un disco preso dalla cineteca riporta all'elenco dei film", () => {
    mostra()
    expect(screen.getByRole('link', { name: '← Torna ai film' })).toHaveAttribute('href', '/streaming')
  })

  it('col disco preso dalla cineteca riporta lì', () => {
    salvaRitorno({ posa: { x: 1, z: 2, direzione: 0, inclinazione: 0 }, cerca: 'alien' })
    mostra()
    expect(screen.getByRole('link', { name: '← Torna alla cineteca' })).toHaveAttribute('href', '/streaming/cineteca')
  })
})
