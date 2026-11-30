import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import IngressoCineteca from './IngressoCineteca'

describe('IngressoCineteca', () => {
  it('dice a che punto è l’allestimento: fatto e da fare', () => {
    render(
      <IngressoCineteca
        passi={[
          { nome: 'Accendo le luci', fatto: true },
          { nome: 'Appendo le locandine', fatto: false },
        ]}
      />,
    )
    const stato = screen.getByRole('status')
    expect(stato).toHaveTextContent('CINETECA')
    expect(screen.getByText('Accendo le luci')).toBeInTheDocument()
    // Ciò che manca ha i puntini: si sta facendo.
    expect(screen.getByText('Appendo le locandine…')).toBeInTheDocument()
  })
})
