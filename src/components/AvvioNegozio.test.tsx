import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import AvvioNegozio from './AvvioNegozio'

function prepara() {
  const video = document.createElement('video')
  const play = vi.spyOn(video, 'play').mockResolvedValue()
  Object.defineProperty(video, 'readyState', { value: 1 })
  return { video, play }
}
it('riprende dai metadati HLS dopo i sottotitoli e rispetta la pausa', () => {
  const { video, play } = prepara()
  const vista = render(<AvvioNegozio video={video} attesa />)
  expect(play).not.toHaveBeenCalled()
  vista.rerender(<AvvioNegozio video={video} attesa={false} />)
  expect(play).toHaveBeenCalledTimes(1)
  fireEvent.playing(video)
  fireEvent.pause(video)
  fireEvent.canPlay(video)
  fireEvent.loadedMetadata(video)
  expect(play).toHaveBeenCalledTimes(1)
})
it('offre un gesto esplicito quando il browser blocca la partenza', async () => {
  const { video, play } = prepara()
  play.mockRejectedValueOnce(new DOMException('bloccato', 'NotAllowedError'))
  render(<AvvioNegozio video={video} attesa={false} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Avvia film' }))
  expect(play).toHaveBeenCalledTimes(2)
  fireEvent.playing(video)
  expect(screen.queryByRole('button', { name: 'Avvia film' })).toBeNull()
})
it('non riavvia una pausa prima che arrivi il primo fotogramma', () => {
  const { video, play } = prepara()
  Object.defineProperty(video, 'paused', { value: false, configurable: true })
  render(<AvvioNegozio video={video} attesa={false} />)
  Object.defineProperty(video, 'paused', { value: true })
  fireEvent.pause(video)
  fireEvent.canPlay(video)
  expect(play).not.toHaveBeenCalled()
})
