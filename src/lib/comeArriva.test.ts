import { describe, expect, it } from 'vitest'
import { comeArriva, eHdr, misuraDi, type StatoFlusso } from './comeArriva'
import { SOLO_H264 } from './codecBrowser'
import type { InfoJellyfin } from './jellyfin'

// Il bollino del lettore: cosa si sta guardando davvero dal server di casa, e
// perché. Le regole sono quelle con cui si chiede il flusso (parametriVideo).

const tutto = { hevc: true, hevc10: true, av1: true }
const video = (v: Partial<NonNullable<InfoJellyfin['video']>>): Pick<InfoJellyfin, 'video'> => ({
  video: { codec: 'hevc', profondita: 10, bitrate: 20_000_000, larghezza: 3840, altezza: 2160, gamma: 'HDR10', ...v },
})
const stato = (s: Partial<StatoFlusso> = {}): StatoFlusso => ({ diretto: false, ridotta: false, soloH264: false, in4k: false, ...s })

describe('misuraDi', () => {
  it('dalle dimensioni vere, anche di un panoramico o di un 4:3', () => {
    expect(misuraDi(3840, 2160)).toBe('4K')
    expect(misuraDi(3840, 1600)).toBe('4K')
    expect(misuraDi(2560, 1440)).toBe('1440p')
    expect(misuraDi(1920, 1080)).toBe('1080p')
    expect(misuraDi(1920, 800)).toBe('1080p')
    expect(misuraDi(1440, 1080)).toBe('1080p')
    expect(misuraDi(1280, 720)).toBe('720p')
    expect(misuraDi(720, 576)).toBe('SD')
  })

  it('con la sola larghezza si dice lo stesso; senza niente non si inventa', () => {
    expect(misuraDi(3840, null)).toBe('4K')
    expect(misuraDi(null, undefined)).toBeNull()
  })
})

describe('eHdr', () => {
  it('tutto ciò che non è gamma normale', () => {
    expect(eHdr('HDR10')).toBe(true)
    expect(eHdr('DOVIWithHDR10')).toBe(true)
    expect(eHdr('HLG')).toBe(true)
    expect(eHdr('SDR')).toBe(false)
    expect(eHdr('DOVIWithSDR')).toBe(false)
    expect(eHdr(null)).toBe(false)
  })
})

it('i PGS richiedono la conversione anche quando il browser legge il video originale', () => {
  const arrivo = comeArriva(video({}), tutto, stato({ pgs: true }))
  expect(arrivo).toMatchObject({ convertito: true, etichetta: 'convertito a 1080p' })
  expect(arrivo.motivo).toContain('PGS')
})

describe('comeArriva: il video arriva com’è', () => {
  it('il file diretto dice la sua misura', () => {
    const a = comeArriva(video({ codec: 'h264', profondita: 8, larghezza: 1920, altezza: 1080, gamma: 'SDR' }), SOLO_H264, stato({ diretto: true }))
    expect(a).toMatchObject({ etichetta: '1080p · diretto', convertito: false })
    expect(a.motivo).toMatch(/così com’è/)
  })

  it('un 4K HDR che il browser decodifica è copiato: 4K HDR, diretto', () => {
    const a = comeArriva(video({}), tutto, stato())
    expect(a).toMatchObject({ etichetta: '4K HDR · diretto', convertito: false })
    // Non è il file diretto: Jellyfin cambia l'involucro, non l'immagine.
    expect(a.motivo).toMatch(/involucro/)
  })

  it('un 4K senza HDR non lo vanta', () => {
    expect(comeArriva(video({ gamma: 'SDR' }), tutto, stato()).etichetta).toBe('4K · diretto')
  })

  it('il Dolby Vision con lo strato HDR10 si copia, e il browser lo vede HDR', () => {
    expect(comeArriva(video({ gamma: 'DOVIWithHDR10' }), tutto, stato()).etichetta).toBe('4K HDR · diretto')
  })

  it('senza misure note dice solo che è diretto', () => {
    expect(comeArriva(video({ codec: 'h264', profondita: 8, larghezza: null, altezza: null, gamma: null }), SOLO_H264, stato({ diretto: true })).etichetta).toBe('diretto')
  })

  it('con «Converti in 4K» accesa un video che si copia resta diretto: la scelta vale solo convertendo', () => {
    expect(comeArriva(video({}), tutto, stato({ in4k: true }))).toMatchObject({ etichetta: '4K HDR · diretto', convertito: false })
  })
})

describe('comeArriva: Jellyfin converte, e si dice perché', () => {
  it('il browser non legge l’HEVC: 1080p, e altrove arriverebbe in 4K', () => {
    const a = comeArriva(video({}), SOLO_H264, stato())
    expect(a).toMatchObject({ etichetta: 'convertito a 1080p', convertito: true })
    expect(a.motivo).toMatch(/Questo browser non legge l’HEVC/)
    expect(a.motivo).toMatch(/arriverebbe com’è, in 4K HDR/)
    // Non si sa che browser è: non lo si nomina.
    expect(a.motivo).not.toMatch(/Firefox/)
    // E come tenere il 4K.
    expect(a.motivo).toMatch(/«Converti in 4K» nelle Impostazioni/)
  })

  it('l’HEVC solo a 8 bit: un file a 10 si converte, e lo si dice così', () => {
    const a = comeArriva(video({}), { hevc: true, hevc10: false, av1: false }, stato())
    expect(a.convertito).toBe(true)
    expect(a.motivo).toMatch(/solo a 8 bit/)
  })

  it('un 1080p convertito resta 1080p, senza consigliare il 4K', () => {
    const a = comeArriva(video({ larghezza: 1920, altezza: 1080, gamma: 'SDR' }), SOLO_H264, stato())
    expect(a.etichetta).toBe('convertito a 1080p')
    expect(a.motivo).toMatch(/arriverebbe com’è, in 1080p\./)
    expect(a.motivo).not.toMatch(/Converti in 4K/)
  })

  it('il Dolby Vision senza strato HDR10 non si copia nemmeno dove l’HEVC si legge', () => {
    const a = comeArriva(video({ gamma: 'DOVI' }), tutto, stato())
    expect(a).toMatchObject({ etichetta: 'convertito a 1080p', convertito: true })
    expect(a.motivo).toMatch(/Dolby Vision senza lo strato HDR10/)
  })

  it('l’H.264 a 10 bit nessun browser lo legge', () => {
    const a = comeArriva(video({ codec: 'h264', profondita: 10, larghezza: 1920, altezza: 1080, gamma: 'SDR' }), tutto, stato())
    expect(a.convertito).toBe(true)
    expect(a.motivo).toMatch(/H\.264 a 10 bit, che nessun browser legge/)
  })

  it('un formato che nessun browser legge, col suo nome', () => {
    const a = comeArriva(video({ codec: 'mpeg4', profondita: 8, larghezza: 720, altezza: 544, gamma: 'SDR' }), tutto, stato())
    expect(a.etichetta).toBe('convertito in SD')
    expect(a.motivo).toMatch(/MPEG-4 \(DivX, XviD\), un formato che nessun browser legge/)
  })

  it('l’AV1 dove non si legge', () => {
    expect(comeArriva(video({ codec: 'av1' }), { hevc: true, hevc10: true, av1: false }, stato()).motivo).toMatch(/non legge l’AV1/)
  })

  it('il ripiego: il browser diceva di leggerlo e poi no', () => {
    const a = comeArriva(video({}), tutto, stato({ soloH264: true }))
    expect(a).toMatchObject({ etichetta: 'convertito a 1080p', convertito: true })
    expect(a.motivo).toMatch(/diceva di leggere il formato del file \(HEVC \(H\.265\)\), ma poi non c’è riuscito/)
  })

  it('la qualità ridotta ricomprime anche ciò che si copierebbe, al più a 720p', () => {
    const a = comeArriva(video({}), tutto, stato({ ridotta: true }))
    expect(a).toMatchObject({ etichetta: 'convertito a 720p', convertito: true })
    expect(a.motivo).toMatch(/Qualità ridotta perché la connessione è lenta/)
    // Un file già più piccolo resta alla sua misura.
    expect(comeArriva(video({ larghezza: 720, altezza: 576 }), tutto, stato({ ridotta: true })).etichetta).toBe('convertito in SD')
  })

  it('con «Converti in 4K» accesa il 4K resta 4K', () => {
    const a = comeArriva(video({}), SOLO_H264, stato({ in4k: true }))
    expect(a).toMatchObject({ etichetta: 'convertito in 4K', convertito: true })
    expect(a.motivo).toMatch(/Questo browser non legge l’HEVC/)
    expect(a.motivo).not.toMatch(/Si ferma a 1080p/)
    // La scelta non ingrandisce niente: un 1080p resta 1080p.
    expect(comeArriva(video({ larghezza: 1920, altezza: 1080 }), SOLO_H264, stato({ in4k: true })).etichetta).toBe('convertito a 1080p')
    // E la connessione lenta vince sulla scelta.
    expect(comeArriva(video({}), SOLO_H264, stato({ in4k: true, ridotta: true })).etichetta).toBe('convertito a 720p')
  })

  it('senza traccia video non si inventa una misura', () => {
    const a = comeArriva({ video: null }, tutto, stato())
    expect(a).toMatchObject({ etichetta: 'convertito', convertito: true })
  })
})

describe('daMostrare', () => {
  it('il bollino c’è quando si perde qualcosa o c’è qualcosa da sapere, non nel caso normale', async () => {
    const { daMostrare } = await import('./comeArriva')
    expect(daMostrare({ etichetta: 'convertito a 1080p', motivo: '', convertito: true })).toBe(true)
    expect(daMostrare({ etichetta: '4K · diretto', motivo: '', convertito: false })).toBe(true)
    expect(daMostrare({ etichetta: '1080p HDR · diretto', motivo: '', convertito: false })).toBe(true)
    expect(daMostrare({ etichetta: '1080p · diretto', motivo: '', convertito: false })).toBe(false)
    expect(daMostrare({ etichetta: 'diretto', motivo: '', convertito: false })).toBe(false)
  })
})
