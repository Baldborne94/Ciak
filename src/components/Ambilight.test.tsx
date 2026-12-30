import { describe, it, expect, vi, afterEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import Ambilight from './Ambilight'

// jsdom non disegna: un canvas senza contesto, come un browser che non ne dà.
vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
afterEach(() => vi.unstubAllGlobals())

describe('Ambilight', () => {
  it('dietro il video un alone decorativo, nascosto a chi legge lo schermo', () => {
    const { container } = render(
      <Ambilight videoRef={createRef<HTMLVideoElement>()} spento={false}>
        <p>il lettore</p>
      </Ambilight>,
    )
    expect(screen.getByText('il lettore')).toBeInTheDocument()
    const alone = screen.getByTestId('ambilight')
    expect(alone).toHaveAttribute('aria-hidden', 'true')
    expect(alone.tagName).toBe('CANVAS')
    expect(container.querySelectorAll('canvas')).toHaveLength(1)
    expect(screen.getByText('il lettore').parentElement).toHaveClass('isolate')
  })

  it('a schermo intero e con meno animazioni chieste non c’è', () => {
    const { rerender } = render(
      <Ambilight videoRef={createRef<HTMLVideoElement>()} spento>
        <p>il lettore</p>
      </Ambilight>,
    )
    expect(screen.queryByTestId('ambilight')).toBeNull()
    // E nessun livello a parte: il video a schermo intero deve stare sopra
    // tutta la pagina, non solo sopra ciò che c'è nell'involucro.
    expect(screen.getByText('il lettore').parentElement).not.toHaveClass('isolate')
    rerender(<p>altro</p>)
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }))
    render(
      <Ambilight videoRef={createRef<HTMLVideoElement>()} spento={false}>
        <p>il lettore</p>
      </Ambilight>,
    )
    expect(screen.queryByTestId('ambilight')).toBeNull()
  })
})

it('sospende il disegno in 4K e lo riprende a 1080p sullo stesso elemento', () => {
  const ref = createRef<HTMLVideoElement>()
  render(<Ambilight videoRef={ref} spento={false} limita4k><video ref={ref} /></Ambilight>)
  const video = ref.current!
  let larghezza = 3840
  Object.defineProperty(video, 'videoWidth', { get: () => larghezza })
  fireEvent.loadedMetadata(video)
  expect(screen.queryByTestId('ambilight')).toBeNull()
  larghezza = 1920
  fireEvent.resize(video)
  expect(screen.getByTestId('ambilight')).toBeInTheDocument()
  expect(ref.current).toBe(video)
})
