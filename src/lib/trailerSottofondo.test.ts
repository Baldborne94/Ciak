import { describe, it, expect } from 'vitest'
import { comando, indirizzoSottofondo, puoPartire, statoDaMessaggio } from './trailerSottofondo'

describe('il trailer in sottofondo', () => {
  it('l’indirizzo: muto, senza comandi, con l’API dei messaggi e la nostra origine', () => {
    const url = new URL(indirizzoSottofondo('abc123', 'https://nas.ts.net:8444'))
    expect(url.origin + url.pathname).toBe('https://www.youtube-nocookie.com/embed/abc123')
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ autoplay: '1', mute: '1', controls: '0', enablejsapi: '1', origin: 'https://nas.ts.net:8444' })
  })

  it('i comandi sono messaggi nel formato che il lettore di YouTube capisce', () => {
    expect(JSON.parse(comando('unMute'))).toEqual({ event: 'command', func: 'unMute', args: [] })
  })

  it('dai messaggi di YouTube si capisce quando suona, quando è finito e quando non va', () => {
    expect(statoDaMessaggio('{"event":"onStateChange","info":1}')).toBe('suona')
    expect(statoDaMessaggio('{"event":"infoDelivery","info":{"playerState":1,"currentTime":0.3}}')).toBe('suona')
    expect(statoDaMessaggio('{"event":"infoDelivery","info":{"playerState":0}}')).toBe('finito')
    expect(statoDaMessaggio({ event: 'onError', info: 150 })).toBe('errore')
    // In pausa, in caricamento, o messaggi d'altro: niente da dire.
    expect(statoDaMessaggio('{"event":"onStateChange","info":3}')).toBeNull()
    expect(statoDaMessaggio('{"event":"infoDelivery","info":{"volume":100}}')).toBeNull()
    expect(statoDaMessaggio('non è JSON')).toBeNull()
    expect(statoDaMessaggio(null)).toBeNull()
  })

  it('non parte con meno animazioni, senza rete, risparmiando dati o su uno schermo piccolo', () => {
    const si = { menoAnimazioni: false, online: true, risparmioDati: false, larghezza: 1280 }
    expect(puoPartire(si)).toBe(true)
    expect(puoPartire({ ...si, menoAnimazioni: true })).toBe(false)
    expect(puoPartire({ ...si, online: false })).toBe(false)
    expect(puoPartire({ ...si, risparmioDati: true })).toBe(false)
    expect(puoPartire({ ...si, larghezza: 390 })).toBe(false)
  })
})
