import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ScheletroLocandine, ScheletroRighe, ScheletroTestata, GRIGLIA_VIDEOTECA } from './Scheletri'

describe('Scheletri', () => {
  it('le locandine vuote sono decorazione; a chi non vede resta una sola frase di stato', () => {
    const { container } = render(<ScheletroLocandine etichetta="Sfoglio la pellicola…" quante={8} />)
    const stati = screen.getAllByRole('status')
    expect(stati).toHaveLength(1)
    expect(stati[0]).toHaveTextContent('Sfoglio la pellicola…')
    // Le forme ci sono, ma nascoste alle tecnologie assistive.
    const forme = container.querySelector('[data-scheletro]')
    expect(forme).toHaveAttribute('aria-hidden', 'true')
    expect(forme!.querySelectorAll('.aspect-\\[2\\/3\\]')).toHaveLength(8)
    // Niente di raggiungibile col Tab né di annunciabile dentro le forme.
    expect(forme!.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(0)
    expect(forme).not.toHaveTextContent(/\S/)
  })

  it('senza etichetta dice quello che diceva il Loader', () => {
    render(<ScheletroLocandine griglia={GRIGLIA_VIDEOTECA} />)
    expect(screen.getByRole('status')).toHaveTextContent('Caricamento in corso…')
  })

  it('le righe del diario, con la testata, hanno comunque un solo stato', () => {
    const { container } = render(<ScheletroRighe etichetta="Sfoglio il diario…" quante={3} intestazione testata />)
    expect(screen.getAllByRole('status')).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent('Sfoglio il diario…')
    const forme = container.querySelector('[data-scheletro]')!
    expect(forme).toHaveAttribute('aria-hidden', 'true')
    expect(forme.querySelectorAll('.h-24.w-16')).toHaveLength(3)
  })

  it('la testata da sola', () => {
    const { container } = render(<ScheletroTestata etichetta="Carico il profilo…" />)
    expect(screen.getByRole('status')).toHaveTextContent('Carico il profilo…')
    expect(container.querySelector('[data-scheletro]')).toHaveAttribute('aria-hidden', 'true')
  })

  it('il luccichio è una classe sola, che index.css ferma per chi chiede meno animazioni', () => {
    const { container } = render(<ScheletroRighe quante={2} />)
    const blocchi = container.querySelectorAll('.scheletro')
    expect(blocchi.length).toBeGreaterThan(0)
    // Nessuna animazione di Tailwind accanto, che il freno di index.css non fermerebbe.
    for (const b of blocchi) expect(b.className).not.toMatch(/animate-/)
  })
})
