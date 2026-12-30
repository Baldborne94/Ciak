import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useFlussoCasa } from './useFlussoCasa'
import { infoDaSorgente } from './jellyfin'
import { CHIAVE_CONVERSIONE_4K } from './conversione4k'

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
  localStorage.clear()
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

function monta(conInfo = info) {
  const onErrore = vi.fn()
  const primaDiCambiare = vi.fn()
  const { result } = renderHook(() => useFlussoCasa({ videoRef: { current: null }, fileId: `jf-${ID}`, casa: true, info: conInfo, sceltaAudio: 0, onErrore, primaDiCambiare }))
  const parametro = (nome: string) => new URL(result.current.hls ?? '').searchParams.get(nome)
  const codec = () => parametro('VideoCodec')
  return { onErrore, primaDiCambiare, codec, parametro, result }
}

// Un 4K in Dolby Vision senza strato HDR10: non si copia in nessun browser.
const dovi = infoDaSorgente({
  Id: ID,
  Path: '/media/Film/Dune (2021).mkv',
  Container: 'mkv',
  MediaStreams: [
    { Index: 0, Type: 'Video', Codec: 'hevc', BitDepth: 10, BitRate: 18_000_000, Width: 3840, Height: 2160, VideoRangeType: 'DOVI' },
    { Index: 1, Type: 'Audio', Codec: 'eac3', Language: 'ita' },
  ],
})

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

  it('dice al lettore come arriva il video: copiato, poi convertito dopo il ripiego, poi ridotto', () => {
    const { result } = monta()
    expect(result.current.arrivo).toMatchObject({ etichetta: '1080p · diretto', convertito: false })
    act(() => errori[errori.length - 1]('Il video non si legge.'))
    expect(result.current.arrivo).toMatchObject({ etichetta: 'convertito a 1080p', convertito: true })
    expect(result.current.arrivo?.motivo).toMatch(/poi non c’è riuscito/)
    act(() => result.current.riduciQualita())
    expect(result.current.arrivo?.etichetta).toBe('convertito a 720p')
  })

  it('un 4K da convertire si chiede a 1080p; con «Converti in 4K» accesa su questo dispositivo, in 4K', () => {
    const spenta = monta(dovi)
    expect(spenta.parametro('MaxWidth')).toBe('1920')
    expect(spenta.result.current.arrivo?.etichetta).toBe('convertito a 1080p')
    localStorage.setItem(CHIAVE_CONVERSIONE_4K, 'true')
    const accesa = monta(dovi)
    expect(accesa.parametro('MaxWidth')).toBe('3840')
    expect(accesa.result.current.arrivo?.etichetta).toBe('convertito in 4K')
    // La connessione lenta vince: la qualità ridotta resta a 720p.
    act(() => accesa.result.current.riduciQualita())
    expect(accesa.parametro('MaxWidth')).toBe('1280')
  })

  it('per un video che non viene dal server di casa non c’è niente da dire', () => {
    const { result } = renderHook(() => useFlussoCasa({ videoRef: { current: null }, fileId: 'loc-abc', casa: false, info: null, sceltaAudio: 0, onErrore: () => {} }))
    expect(result.current.arrivo).toBeNull()
  })
})

it('riduce un 4K copiabile a Full HD senza perdere audio e preferenza del dispositivo', () => {
  localStorage.setItem(CHIAVE_CONVERSIONE_4K, 'true')
  const dati = { ...dovi, video: { ...dovi.video!, gamma: 'HDR10' } }
  const { result, primaDiCambiare, parametro } = monta(dati)
  const sessione = parametro('PlaySessionId')
  expect(parametro('allowVideoStreamCopy')).toBe('true')
  act(() => result.current.passaFullHd())
  expect(parametro('PlaySessionId')).not.toBe(sessione)
  expect(parametro('MaxWidth')).toBe('1920')
  expect(parametro('MaxHeight')).toBe('1080')
  expect(parametro('AudioStreamIndex')).toBe('1')
  expect(parametro('allowVideoStreamCopy')).toBe('false')
  expect(result.current.arrivo?.motivo).toContain('fotogrammi')
  expect(primaDiCambiare).toHaveBeenCalledOnce()
  act(() => result.current.qualitaPiena())
  expect(parametro('allowVideoStreamCopy')).toBe('true')
  expect(localStorage.getItem(CHIAVE_CONVERSIONE_4K)).toBe('true')
})
