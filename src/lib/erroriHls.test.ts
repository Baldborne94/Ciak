import { describe, expect, it } from 'vitest'
import { esitoErroreHls, RIPRESE_HLS } from './erroriHls'

const indice = (code: number | undefined, responseText?: string) => ({
  fatal: true,
  type: 'networkError',
  details: 'manifestLoadError',
  response: code === undefined ? undefined : { code },
  networkDetails: responseText === undefined ? undefined : { responseText },
})

describe('esitoErroreHls', () => {
  it('un errore non fatale lo gestisce hls.js da sé', () => {
    expect(esitoErroreHls({ fatal: false, type: 'networkError', details: 'fragLoadError' }, 0)).toEqual({ azione: 'ignora' })
  })

  it('l’indice rifiutato si dice subito, col codice: riprovare a scaricare i pezzi non serve', () => {
    // Era il caso di Jellyfin 10.11 col solo `api_key`: 401, e il lettore
    // restava fermo venti secondi per poi incolpare il PC spento.
    const esito = esitoErroreHls(indice(401), 0)
    expect(esito.azione).toBe('ferma')
    expect(esito.azione === 'ferma' && esito.messaggio).toMatch(/HTTP 401/)
    expect(esito.azione === 'ferma' && esito.messaggio).not.toMatch(/PC è acceso/)
  })

  it('il 403 dice quale permesso manca in Jellyfin', () => {
    const esito = esitoErroreHls(indice(403), 0)
    expect(esito.azione === 'ferma' && esito.messaggio).toMatch(/HTTP 403.*transcodifica/)
  })

  it('un altro rifiuto riporta il codice e, accorciato, il perché di Jellyfin', () => {
    const esito = esitoErroreHls(indice(400, `<html><body>Error processing request ${'x'.repeat(300)}</body></html>`), 0)
    expect(esito.azione).toBe('ferma')
    const messaggio = esito.azione === 'ferma' ? esito.messaggio : ''
    expect(messaggio).toMatch(/HTTP 400.*Error processing request/)
    expect(messaggio).not.toMatch(/<html>/)
    expect(messaggio.length).toBeLessThan(260)
  })

  it('senza nessuna risposta è il server che non c’è', () => {
    const esito = esitoErroreHls(indice(undefined), 0)
    expect(esito.azione === 'ferma' && esito.messaggio).toMatch(/non risponde più/)
  })

  it('gli intoppi sui pezzi si riprovano qualche volta, poi ci si ferma', () => {
    const pezzo = { fatal: true, type: 'networkError', details: 'fragLoadError' }
    expect(esitoErroreHls(pezzo, 0)).toEqual({ azione: 'riprova' })
    expect(esitoErroreHls(pezzo, RIPRESE_HLS).azione).toBe('ferma')
    const media = { fatal: true, type: 'mediaError', details: 'bufferStalledError' }
    expect(esitoErroreHls(media, 0)).toEqual({ azione: 'recupera' })
    const fermo = esitoErroreHls(media, RIPRESE_HLS)
    expect(fermo.azione === 'ferma' && fermo.messaggio).toMatch(/non riesce a convertire.*bufferStalledError/)
  })
})
