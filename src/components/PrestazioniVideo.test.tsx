import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { datiHls } from '../lib/prestazioniVideo'
import PrestazioniVideo from './PrestazioniVideo'

afterEach(() => vi.useRealTimers())

it('mostra le misure solo in prova e cambia una volta sola dopo perdite persistenti', () => {
  vi.useFakeTimers()
  const video = document.createElement('video')
  let tempo = 10
  Object.defineProperties(video, {
    currentTime: { get: () => tempo },
    paused: { value: false },
    videoWidth: { value: 3840 },
    videoHeight: { value: 2076 },
    readyState: { value: 4 },
    buffered: { value: { length: 1, start: () => 0, end: () => tempo + 30 } },
    getVideoPlaybackQuality: { value: () => ({ totalVideoFrames: tempo * 24, droppedVideoFrames: tempo * 2 }) },
  })
  datiHls.set(video, { bitrate: 12000000, codec: 'avc1' })
  const adatta = vi.fn()
  const { rerender } = render(<PrestazioniVideo video={video} prova adatta={adatta} />)
  const regione = screen.getByRole('region', { name: 'Prestazioni video' })
  expect(regione).toHaveTextContent('3840 × 2076')
  expect(regione).toHaveTextContent('H.264')
  expect(regione).toHaveTextContent('12 Mb/s')
  expect(regione).toHaveTextContent('30 s')
  const avanza = () => act(() => { tempo += 10; vi.advanceTimersByTime(2000) })
  avanza()
  avanza()
  fireEvent.seeking(video)
  avanza()
  avanza()
  avanza()
  expect(adatta).not.toHaveBeenCalled()
  avanza()
  avanza()
  expect(adatta).toHaveBeenCalledOnce()
  rerender(<PrestazioniVideo video={video} prova={false} adatta={adatta} />)
  expect(screen.queryByRole('region')).toBeNull()
})
