// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useHls } from './useLettoreCasa'
import { datiHls } from './prestazioniVideo'

const { avvio, distruggi, segmento } = vi.hoisted(() => ({
  avvio: vi.fn(),
  distruggi: vi.fn(),
  segmento: { ricevuto: vi.fn() as (evento: string, dati: unknown) => void },
}))

vi.mock('hls.js/light', () => ({
  default: class {
    static isSupported = () => true
    static Events = { ERROR: 'errore', FRAG_LOADED: 'segmento' }
    levels = [{ videoCodec: 'avc1.424029' }]
    constructor(opzioni: unknown) { avvio(opzioni) }
    on(evento: string, ricevi: typeof segmento.ricevuto) {
      if (evento === 'segmento') segmento.ricevuto = ricevi
    }
    loadSource() {}
    attachMedia() {}
    destroy = distruggi
  },
}))

it('al cambio qualità parte dal segmento corrente e misura il bitrate del nuovo flusso', async () => {
  const ref = { current: document.createElement('video') }
  const ripresa = { current: 0 }
  const errore = vi.fn()
  const { rerender, unmount } = renderHook((url) => useHls(ref, url, ripresa, errore), { initialProps: '4k' })
  await waitFor(() => expect(avvio).toHaveBeenCalledWith(expect.objectContaining({ startPosition: -1 })))
  ripresa.current = 332.25
  rerender('full-hd')
  await waitFor(() => expect(avvio).toHaveBeenCalledWith(expect.objectContaining({ startPosition: 332.25 })))
  expect(distruggi).toHaveBeenCalledOnce()
  segmento.ricevuto('segmento', { frag: { level: 0, sn: 55, duration: 6, type: 'main' }, payload: { byteLength: 4500000 } })
  expect(datiHls.get(ref.current)).toEqual({ codec: 'avc1', bitrate: 6000000 })
  ripresa.current = 0
  rerender('full-hd')
  expect(avvio).toHaveBeenCalledTimes(2)
  unmount()
  expect(datiHls.has(ref.current)).toBe(false)
  expect(errore).not.toHaveBeenCalled()
})
