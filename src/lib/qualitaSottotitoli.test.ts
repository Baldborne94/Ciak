import { describe, it, expect } from 'vitest'
import { descriviTraccia, ordinaPerQualita, qualitaVtt } from './qualitaSottotitoli'

// Fra più sottotitoli nella stessa lingua e senza nome (Chernobyl: tre tracce
// «eng» dentro l'MP4) quale mostrare: quello completo, non quello dei soli
// cartelli né quello per non udenti.

const battuta = (i: number, testo: string) => `${i}\n00:${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}.000 --> 00:${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}.900\n${testo}\n`
const vtt = (righe: string[]) => `WEBVTT\n\n${righe.map((r, i) => battuta(i + 1, r)).join('\n')}`

const completo = vtt(Array.from({ length: 400 }, (_, i) => `Battuta ${i}`))
const perNonUdenti = vtt(Array.from({ length: 460 }, (_, i) => (i % 6 === 0 ? '[porta che sbatte]' : i % 9 === 0 ? '♪ musica ♪' : `- Battuta ${i}`)))
const cartelli = vtt(['PRIPYAT', 'CENTRALE NUCLEARE V.I. LENIN', 'KIEV'])

describe('qualitaVtt', () => {
  it('conta le battute, e quante sono solo rumori o musica', () => {
    expect(qualitaVtt(completo)).toEqual({ battute: 400, rumori: 0 })
    const sdh = qualitaVtt(perNonUdenti)
    expect(sdh.battute).toBe(460)
    expect(sdh.rumori).toBeGreaterThan(0.1)
    expect(qualitaVtt(cartelli).battute).toBe(3)
    expect(qualitaVtt('WEBVTT\n\n')).toEqual({ battute: 0, rumori: 0 })
  })
})

describe('ordinaPerQualita', () => {
  const t = (chiave: string, lingua: string | null, vttTesto: string, extra: { titolo?: string; forzato?: boolean } = {}) => ({ chiave, lingua, titolo: extra.titolo ?? '', forzato: extra.forzato ?? false, ...qualitaVtt(vttTesto) })

  it('Chernobyl: fra tre inglesi senza nome prima il completo, poi quello per non udenti, ultimi i cartelli', () => {
    const ordinate = ordinaPerQualita([t('2', 'eng', cartelli), t('4', 'eng', perNonUdenti), t('5', 'eng', completo)])
    expect(ordinate.map((x) => x.chiave)).toEqual(['5', '4', '2'])
  })

  it('le lingue restano nel loro ordine: italiano, inglese, il resto', () => {
    const ordinate = ordinaPerQualita([t('a', 'eng', completo), t('b', null, completo), t('c', 'ita', cartelli), t('d', 'ita', completo)])
    expect(ordinate.map((x) => x.chiave)).toEqual(['d', 'c', 'a', 'b'])
  })

  it('il segno «forzato» e il nome «SDH» contano anche dove le battute non bastano a dirlo', () => {
    const ordinate = ordinaPerQualita([t('f', 'eng', completo, { forzato: true }), t('s', 'eng', completo, { titolo: 'English SDH' }), t('n', 'eng', completo)])
    expect(ordinate.map((x) => x.chiave)).toEqual(['n', 's', 'f'])
  })
})

describe('descriviTraccia', () => {
  it('nel menu CC si capisce quale è quale', () => {
    const tutte = [
      { lingua: 'eng', titolo: '', forzato: false, ...qualitaVtt(completo) },
      { lingua: 'eng', titolo: '', forzato: false, ...qualitaVtt(perNonUdenti) },
      { lingua: 'eng', titolo: '', forzato: false, ...qualitaVtt(cartelli) },
    ]
    expect(tutte.map((x) => descriviTraccia(x, tutte))).toEqual([null, 'per non udenti', 'solo cartelli'])
  })
})
