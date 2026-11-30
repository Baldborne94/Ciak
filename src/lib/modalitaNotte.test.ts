import { describe, it, expect } from 'vitest'
import { analizzatoreDi, assicuraCollegato, COMPRESSORE, GUADAGNO, giaCollegato, instrada, sorgenteElaborabile, type ContestoAudio, type Nodo } from './modalitaNotte'

const ORIGINE = 'https://ciak.example'

describe('sorgenteElaborabile', () => {
  it('il file del disco e la stessa origine sì', () => {
    expect(sorgenteElaborabile('blob:https://ciak.example/123', ORIGINE)).toBe(true)
    expect(sorgenteElaborabile('/video/film.mp4', ORIGINE)).toBe(true)
    expect(sorgenteElaborabile('https://ciak.example/x.mp4', ORIGINE)).toBe(true)
  })
  it('il file diretto dal server di casa no: il compressore sentirebbe solo silenzio', () => {
    expect(sorgenteElaborabile('http://192.168.1.10:8096/Videos/abc/stream?static=true', ORIGINE)).toBe(false)
    expect(sorgenteElaborabile('', ORIGINE)).toBe(false)
    expect(sorgenteElaborabile(null, ORIGINE)).toBe(false)
  })
})

// Un Web Audio finto che annota i collegamenti.
function contestoFinto() {
  const collegamenti = new Set<string>()
  let sorgenti = 0
  const nodo = (nome: string): Nodo & { nome: string } => ({
    nome,
    connect(d: Nodo) {
      collegamenti.add(`${nome}→${(d as unknown as { nome: string }).nome}`)
    },
    disconnect() {
      for (const c of [...collegamenti]) if (c.startsWith(`${nome}→`)) collegamenti.delete(c)
    },
  })
  const param = () => ({ value: 0 })
  const compressore = Object.assign(nodo('compressore'), {
    threshold: param(),
    knee: param(),
    ratio: param(),
    attack: param(),
    release: param(),
  })
  const guadagno = Object.assign(nodo('guadagno'), { gain: param() })
  const orecchio = Object.assign(nodo('orecchio'), { fftSize: 0 })
  const ctx: ContestoAudio = {
    destination: nodo('casse'),
    createMediaElementSource: () => {
      sorgenti++
      return nodo('film')
    },
    createDynamicsCompressor: () => compressore,
    createGain: () => guadagno,
    createAnalyser: () => orecchio,
  }
  return { ctx, collegamenti, compressore, guadagno, sorgenti: () => sorgenti }
}

describe('instrada', () => {
  it('accesa: il film passa dal compressore e dal guadagno prima delle casse', () => {
    const f = contestoFinto()
    const el = {} as HTMLMediaElement
    instrada(f.ctx, el, true)
    expect([...f.collegamenti].sort()).toEqual(['compressore→guadagno', 'film→orecchio', 'guadagno→casse', 'orecchio→compressore'])
    expect(f.compressore.ratio.value).toBe(COMPRESSORE.ratio)
    expect(f.compressore.threshold.value).toBe(COMPRESSORE.threshold)
    expect(f.guadagno.gain.value).toBe(GUADAGNO)
  })

  it('per la sincronia si collega senza accendere niente, e l’orecchio resta in catena', () => {
    const f = contestoFinto()
    const el = {} as HTMLMediaElement
    expect(analizzatoreDi(el)).toBeNull()
    const orecchio = assicuraCollegato(f.ctx, el)
    expect([...f.collegamenti].sort()).toEqual(['film→orecchio', 'orecchio→casse'])
    expect(analizzatoreDi(el)).toBe(orecchio)
    expect(assicuraCollegato(f.ctx, el)).toBe(orecchio)
    expect(f.sorgenti()).toBe(1)
  })

  it('spenta: il film va dritto alle casse (passando dall’orecchio), e l’elemento non si ricollega una seconda volta', () => {
    const f = contestoFinto()
    const el = {} as HTMLMediaElement
    expect(giaCollegato(el)).toBe(false)
    instrada(f.ctx, el, true)
    instrada(f.ctx, el, false)
    expect([...f.collegamenti].sort()).toEqual(['film→orecchio', 'orecchio→casse'])
    instrada(f.ctx, el, true)
    expect(f.sorgenti()).toBe(1)
    expect(giaCollegato(el)).toBe(true)
  })
})
