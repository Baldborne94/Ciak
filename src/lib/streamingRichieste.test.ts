import { describe, expect, it, vi } from 'vitest'

// Cosa la videoteca chiede al database: le colonne che usa (non «*»: id e
// user_id erano un sesto dei 6 MB), solo le righe utili per i pulsanti
// «Guarda», e le righe da dimenticare a gruppi, che migliaia di id in un
// indirizzo solo non ci stanno.

const chiamate = vi.hoisted(() => [] as { metodo: string; args: unknown[] }[])

vi.mock('./supabase', () => {
  function query() {
    const q: Record<string, unknown> = {}
    for (const metodo of ['select', 'eq', 'or', 'order', 'range', 'delete', 'in']) {
      q[metodo] = (...args: unknown[]) => (chiamate.push({ metodo, args }), q)
    }
    q.then = (ok: (r: { data: unknown[]; error: null }) => unknown) => Promise.resolve({ data: [], error: null }).then(ok)
    return q
  }
  return { supabase: { from: () => query() } }
})

const { elencaStreaming, elencaStreamingConTitolo, dimenticaRighe } = await import('./streaming')

const di = (metodo: string) => chiamate.filter((c) => c.metodo === metodo).map((c) => c.args)

describe('le richieste della videoteca', () => {
  it('chiede le colonne di VoceStreaming, senza id e user_id', async () => {
    chiamate.length = 0
    await elencaStreaming('u')
    const [[colonne]] = di('select') as [[string]]
    const elenco = colonne.split(',')
    expect(elenco).toContain('drive_file_id')
    expect(elenco).toContain('visto_il')
    expect(elenco).toContain('updated_at')
    expect(elenco).not.toContain('id')
    expect(elenco).not.toContain('user_id')
    expect(colonne).not.toContain('*')
  })

  it('per i pulsanti «Guarda» chiede solo i file con un titolo o lasciati a metà', async () => {
    chiamate.length = 0
    await elencaStreamingConTitolo('u')
    expect(di('eq')).toContainEqual(['user_id', 'u'])
    expect(di('or')).toEqual([['tmdb_id.not.is.null,posizione.gt.0']])
  })

  it('dimentica le righe a gruppi di duecento, solo dell’utente', async () => {
    chiamate.length = 0
    const ids = Array.from({ length: 450 }, (_, i) => `jf-${i}`)
    await dimenticaRighe('u', ids)
    expect(di('delete')).toHaveLength(3)
    const gruppi = di('in') as [string, string[]][]
    expect(gruppi.map(([colonna, g]) => [colonna, g.length])).toEqual([
      ['drive_file_id', 200],
      ['drive_file_id', 200],
      ['drive_file_id', 50],
    ])
    expect(gruppi.flatMap(([, g]) => g)).toEqual(ids)
    expect(di('eq').filter(([c]) => c === 'user_id')).toHaveLength(3)
  })
})
