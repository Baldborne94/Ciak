import { describe, expect, it } from 'vitest'
import { copiabile, decodificaDa, SOLO_H264 } from './codecBrowser'

const tutto = { hevc: true, hevc10: true, av1: true }

describe('decodificaDa', () => {
  it('chiede al browser l’HEVC a 8 e 10 bit e l’AV1, ognuno per sé', () => {
    expect(decodificaDa((t) => t.includes('hvc1.1.'))).toEqual({ hevc: true, hevc10: false, av1: false })
    expect(decodificaDa(() => true)).toEqual(tutto)
  })

  it('un browser che non sa rispondere vale come uno che legge solo l’H.264', () => {
    expect(
      decodificaDa(() => {
        throw new Error('no')
      }),
    ).toEqual(SOLO_H264)
  })
})

describe('copiabile', () => {
  it('l’H.264 a 8 bit sempre; a 10 bit mai, nessun browser lo legge', () => {
    expect(copiabile({ codec: 'h264', profondita: 8 }, SOLO_H264)).toBe(true)
    expect(copiabile({ codec: 'h264', profondita: 10 }, tutto)).toBe(false)
  })

  it('l’HEVC e l’AV1 solo dove il browser li decodifica, e l’HEVC a 10 bit solo col Main10', () => {
    expect(copiabile({ codec: 'hevc', profondita: 10 }, SOLO_H264)).toBe(false)
    expect(copiabile({ codec: 'hevc', profondita: 8 }, { ...SOLO_H264, hevc: true })).toBe(true)
    expect(copiabile({ codec: 'hevc', profondita: 10 }, { ...SOLO_H264, hevc: true })).toBe(false)
    expect(copiabile({ codec: 'hevc', profondita: 10, gamma: 'HDR10' }, tutto)).toBe(true)
    expect(copiabile({ codec: 'av1', profondita: 10 }, tutto)).toBe(true)
    expect(copiabile({ codec: 'mpeg4', profondita: 8 }, tutto)).toBe(false)
    expect(copiabile(null, tutto)).toBe(false)
  })

  it('il Dolby Vision senza strato HDR10 no (viola e verde); con lo strato sì', () => {
    expect(copiabile({ codec: 'hevc', profondita: 10, gamma: 'DOVI' }, tutto)).toBe(false)
    expect(copiabile({ codec: 'hevc', profondita: 10, gamma: 'DOVIWithHDR10' }, tutto)).toBe(true)
  })
})
