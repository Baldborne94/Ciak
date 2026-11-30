import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import SincronizzaDaSolo from './SincronizzaDaSolo'

const VTT = 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nCiao\n'

function conVideo(src: string) {
  const ref = createRef<HTMLVideoElement>()
  const video = document.createElement('video')
  video.src = src
  ;(ref as { current: HTMLVideoElement | null }).current = video
  return ref
}

afterEach(() => vi.unstubAllGlobals())

describe('SincronizzaDaSolo', () => {
  it('senza un sottotitolo in vista non c’è', () => {
    const { container } = render(<SincronizzaDaSolo videoRef={conVideo('blob:x')} suono={null} vtt={null} onImposta={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('col file diretto del server di casa dice come fare invece di ascoltare il silenzio', async () => {
    const onImposta = vi.fn()
    render(<SincronizzaDaSolo videoRef={conVideo('https://casa.example/Videos/1/stream')} suono={null} vtt={VTT} onImposta={onImposta} />)
    await userEvent.click(screen.getByRole('button', { name: '🎧 Sincronizza da solo' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/modalità notte/)
    expect(onImposta).not.toHaveBeenCalled()
  })

  it('in un browser senza Web Audio lo dice', async () => {
    vi.stubGlobal('AudioContext', undefined)
    render(<SincronizzaDaSolo videoRef={conVideo('blob:http://localhost/film')} suono={null} vtt={VTT} onImposta={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: '🎧 Sincronizza da solo' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Questo browser non lascia ascoltare l’audio.')
  })
})
