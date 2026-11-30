import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { PAGINE_STREAMING, classePassaggio, eLettore, passaggioPer } from './passaggioPagina'

describe('passaggio fra le pagine', () => {
  it('le pagine comuni affiorano scorrendo appena', () => {
    expect(passaggioPer('/')).toBe('scorre')
    expect(passaggioPer('/diario')).toBe('scorre')
    expect(passaggioPer('/title/movie/550')).toBe('scorre')
    expect(passaggioPer('/streaming')).toBe('scorre')
    expect(passaggioPer('/streaming/salute')).toBe('scorre')
    expect(classePassaggio('/search')).toBe('pagina-scorre')
  })

  it('la Cineteca solo in dissolvenza: uno spostamento sfaserebbe la sala in 3D', () => {
    expect(passaggioPer('/streaming/cineteca')).toBe('dissolve')
    expect(passaggioPer('/streaming/negozio')).toBe('dissolve')
    expect(classePassaggio('/streaming/cineteca')).toBe('pagina-dissolve')
  })

  it('il lettore entra senza passaggio: ha già il suo, e lo schermo intero', () => {
    expect(eLettore('/streaming/loc-abc123')).toBe(true)
    expect(eLettore('/streaming/jf-42')).toBe(true)
    expect(passaggioPer('/streaming/loc-abc123')).toBe('nessuno')
    expect(classePassaggio('/streaming/jf-42')).toBeUndefined()
    expect(eLettore('/streaming')).toBe(false)
    expect(eLettore('/streaming/dialoghi')).toBe(false)
  })

  // Una pagina nuova sotto /streaming che manca dall'elenco sarebbe presa per
  // il lettore: niente di rotto, ma niente passaggio, e nessuno se ne
  // accorgerebbe. Il test la trova leggendo le rotte di App.tsx.
  it('conosce tutte le pagine fisse sotto /streaming di App.tsx', () => {
    const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8')
    const fisse = [...app.matchAll(/path="streaming\/([a-z][\w-]*)"/g)].map((m) => m[1])
    expect(fisse.length).toBeGreaterThan(0)
    for (const nome of fisse) {
      expect(PAGINE_STREAMING.has(nome), `/streaming/${nome} manca da PAGINE_STREAMING`).toBe(true)
    }
  })
})

describe('chi ha chiesto meno animazioni', () => {
  // Il freno sta nel CSS: lo si controlla lì, perché jsdom non applica i fogli di stile.
  const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8')
  const freni = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([^}]*\})/g)].map((m) => m[1]).join('\n')

  it('non vede scorrere le pagine', () => {
    expect(freni).toMatch(/\.pagina-scorre, \.pagina-dissolve \{ animation: none; \}/)
  })

  it('non vede luccicare gli scheletri', () => {
    expect(freni).toMatch(/\.scheletro \{ animation: none;/)
  })
})
