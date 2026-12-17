import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readFile } from 'node:fs/promises'
import type { RispostaApi } from '../server/ciak'
import stato from './stato-backup'

vi.mock('node:fs/promises', () => ({ readFile: vi.fn() }))
beforeEach(() => {
  vi.stubEnv('MONITORA_BACKUP', '1')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ id: 'utente' })))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetAllMocks()
})
async function leggi(authorization = 'Bearer test') {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), end: vi.fn(), setHeader: vi.fn() }
  await stato({ method: 'GET', query: {}, headers: { authorization } }, res as unknown as RispostaApi)
  expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store')
  return res
}
it('blocca le richieste senza sessione valida prima della lettura', async () => {
  expect((await leggi('')).status).toHaveBeenCalledWith(401)
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 401 }))
  expect((await leggi()).status).toHaveBeenCalledWith(401)
  expect(readFile).not.toHaveBeenCalled()
})
it('restituisce solo lo stato e rifiuta i dati scaduti o illeggibili', async () => {
  vi.mocked(fetch).mockImplementation(async () => Response.json({ id: 'utente' }))
  for (const [stato, minuti, esito] of [['ok', 0, 'ok'], ['assente', 0, 'assente'], ['danneggiato', 0, 'danneggiato'],
    ['ok', 31, 'errore'], ['ok', -1, 'errore'], ['ignoto', 0, 'errore']] as const) {
    vi.mocked(readFile).mockResolvedValueOnce(JSON.stringify({ stato, controllo: Date.now() - minuti * 60000, privato: 'xyz' }))
    expect((await leggi()).json).toHaveBeenCalledWith({ stato: esito })
  }
  vi.mocked(readFile).mockRejectedValueOnce(new Error('file assente'))
  expect((await leggi()).status).toHaveBeenCalledWith(503)
})
