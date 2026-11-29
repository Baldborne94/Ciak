import { describe, it, expect } from 'vitest'
import { scriviFacendoPosto } from './spazioLocale'

// Un localStorage che finisce lo spazio come quello vero: oltre un tetto di
// caratteri la scrittura fallisce con QuotaExceededError.
function archivio(tetto: number, iniziali: Record<string, string> = {}): Storage {
  const dati = new Map(Object.entries(iniziali))
  const usato = (senza?: string) => [...dati].reduce((n, [k, v]) => n + (k === senza ? 0 : k.length + v.length), 0)
  return {
    get length() {
      return dati.size
    },
    key: (i: number) => [...dati.keys()][i] ?? null,
    getItem: (k: string) => dati.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (usato(k) + k.length + v.length > tetto) throw new DOMException('pieno', 'QuotaExceededError')
      dati.set(k, v)
    },
    removeItem: (k: string) => void dati.delete(k),
    clear: () => dati.clear(),
  }
}

const SESSIONE = 'sb-bloodnas-auth-token'

describe('scriviFacendoPosto', () => {
  it('con spazio libero scrive e basta', () => {
    const s = archivio(1000, { 'ciak:offline:collezione': 'x'.repeat(100) })
    expect(scriviFacendoPosto(s, SESSIONE, 'token')).toEqual([])
    expect(s.getItem(SESSIONE)).toBe('token')
    expect(s.getItem('ciak:offline:collezione')).not.toBeNull()
  })

  it('a spazio finito la sessione si salva lo stesso: via le copie ricostruibili, dalla più pesante', () => {
    const s = archivio(1000, {
      'ciak:offline:collezione': 'x'.repeat(500),
      'ciak:title-facts:v1': 'x'.repeat(300),
      'ciak:stagioni-tmdb:v1': 'x'.repeat(50),
      // Scelte dell'utente: non si toccano.
      'ciak:salta-sigle': 'x'.repeat(60),
      'ciak:posizione:loc-1': 'x'.repeat(30),
    })
    expect(scriviFacendoPosto(s, SESSIONE, 't'.repeat(200))).toEqual(['ciak:offline:collezione'])
    expect(s.getItem(SESSIONE)).toBe('t'.repeat(200))
    expect(s.getItem('ciak:title-facts:v1')).not.toBeNull()
    expect(s.getItem('ciak:salta-sigle')).not.toBeNull()
  })

  it('i rimasugli di versioni vecchie se ne vanno per primi', () => {
    const s = archivio(400, {
      'ciak:riconoscimento-v15:loc-a': 'x'.repeat(60),
      'ciak:riconoscimento-v16:loc-a': '1',
      'ciak:titolo-originale-v2:loc-a': 'x'.repeat(40),
      'ciak:offline:collezione': 'x'.repeat(200),
    })
    const tolte = scriviFacendoPosto(s, SESSIONE, 't'.repeat(80))
    expect(tolte).toEqual(['ciak:riconoscimento-v15:loc-a', 'ciak:titolo-originale-v2:loc-a'])
    // La versione in uso resta, e la copia dell'archivio pure: è bastato il resto.
    expect(s.getItem('ciak:riconoscimento-v16:loc-a')).toBe('1')
    expect(s.getItem('ciak:offline:collezione')).not.toBeNull()
  })

  it('se nemmeno togliendo le copie c’è posto, l’errore torna a chi scrive', () => {
    const s = archivio(100, { 'ciak:salta-sigle': 'x'.repeat(80) })
    expect(() => scriviFacendoPosto(s, SESSIONE, 't'.repeat(50))).toThrow('pieno')
    expect(s.getItem('ciak:salta-sigle')).not.toBeNull()
  })

  it('un errore che non è di spazio passa com’è', () => {
    const s = archivio(1000)
    s.setItem = () => {
      throw new Error('negato')
    }
    expect(() => scriviFacendoPosto(s, SESSIONE, 'x')).toThrow('negato')
  })
})
