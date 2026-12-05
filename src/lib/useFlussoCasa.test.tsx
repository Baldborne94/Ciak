import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useFlussoCasa } from './useFlussoCasa'
import { infoDaSorgente } from './jellyfin'

// Il flusso del server di casa senza hls.js né Jellyfin: conta quale
// indirizzo si chiede e cosa succede quando il browser non legge la copia.

const errori: ((m: string) => void)[] = []
vi.mock('./useLettoreCasa', () => ({
  useHls: (_v: unknown, _url: string | null, _k: unknown, suErrore: (m: string) => void) => {
    errori.push(suErrore)
  },
}))
vi.mock('./codecBrowser', async (originale) => ({
  ...(await originale<typeof import('./codecBrowser')>()),
  decodificaBrowser: () => ({ hevc: true, hevc10: true, av1: false }),
}))
vi.mock('./logFailure', () => ({ logFailure: () => () => {} }))

beforeEach(() => {
  errori.length = 0
  localStorage.setItem('ciak:jellyfin', JSON.stringify({ url: 'https://casa.ts.net', token: 't', userId: 'u', utente: 'ale' }))
})

const ID = '06006283103f8493628d6b5b9a95da9d'
const info = infoDaSorgente({
  Id: ID,
  Path: '/media/Film/Fast & Furious 6 (2013).mkv',
  Container: 'mkv',
  MediaStreams: [
    { Index: 0, Type: 'Video', Codec: 'hevc', BitDepth: 10, BitRate: 8_000_000, Width: 1920 },
    { Index: 1, Type: 'Audio', Codec: 'eac3', Language: 'ita' },
  ],
})

function monta() {
  const onErrore = vi.fn()
  const primaDiCambiare = vi.fn()
  const { result } = renderHook(() => useFlussoCasa({ videoRef: { current: null }, fileId: `jf-${ID}`, casa: true, info, sceltaAudio: 0, onErrore, primaDiCambiare }))
  const codec = () => new URL(result.current.hls ?? '').searchParams.get('VideoCodec')
  return { onErrore, primaDiCambiare, codec }
}

describe('useFlussoCasa', () => {
  it('un HEVC che il browser decodifica si chiede copiato', () => {
    const { codec } = monta()
    expect(codec()).toBe('h264,hevc')
  })

  it('se poi il browser la copia non la legge, si torna alla conversione in H.264 da dove si era, una volta', () => {
    const { codec, onErrore, primaDiCambiare } = monta()
    act(() => errori[errori.length - 1]('Il video non si legge.'))
    expect(codec()).toBe('h264')
    expect(primaDiCambiare).toHaveBeenCalledTimes(1)
    expect(onErrore).not.toHaveBeenCalled()
    // Anche la conversione fallisce: questo sì si dice.
    act(() => errori[errori.length - 1]('Il server non risponde.'))
    expect(onErrore).toHaveBeenCalledWith('Il server non risponde.')
  })
})
