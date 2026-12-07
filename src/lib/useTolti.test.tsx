import { beforeEach, describe, it, expect, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { CHIAVE_TOLTI } from './continuaAGuardare'

// I tolti di «Continua a guardare» uguali su ogni dispositivo: quelli
// dell'account arrivano qui, quelli solo di qui vanno all'account.

const account = vi.hoisted(() => ({ righe: {} as Record<string, string>, salvati: [] as Record<string, string>[], rotto: false }))
vi.mock('./auth', () => ({ useAuth: () => ({ user: { id: 'u' } }) }))
vi.mock('./logFailure', () => ({ logFailure: () => () => {} }))
vi.mock('./toltiAccount', () => ({
  leggiToltiAccount: vi.fn(async () => {
    if (account.rotto) throw new Error('relation "user_continua_tolti" does not exist')
    return account.righe
  }),
  salvaToltiAccount: vi.fn(async (_u: string, t: Record<string, string>) => {
    account.salvati.push(t)
  }),
}))

const { useTolti } = await import('./useTolti')

describe('useTolti', () => {
  beforeEach(() => {
    localStorage.clear()
    account.righe = {}
    account.salvati = []
    account.rotto = false
  })

  it('ciò che si è tolto su un altro dispositivo arriva qui', async () => {
    account.righe = { 'loc-song': '2026-12-01T20:00:00Z' }
    const { result } = renderHook(() => useTolti())
    await waitFor(() => expect(result.current[0]).toEqual({ 'loc-song': '2026-12-01T20:00:00Z' }))
    // E resta anche sul dispositivo, per quando non c'è rete.
    expect(JSON.parse(localStorage.getItem(CHIAVE_TOLTI) ?? '{}')).toHaveProperty('loc-song')
  })

  it('ciò che sapeva solo questo dispositivo va all’account', async () => {
    localStorage.setItem(CHIAVE_TOLTI, JSON.stringify({ 'loc-vecchio': '2026-10-01T20:00:00Z' }))
    renderHook(() => useTolti())
    await waitFor(() => expect(account.salvati).toEqual([{ 'loc-vecchio': '2026-10-01T20:00:00Z' }]))
  })

  it('un ✕ vale subito qui e va all’account', async () => {
    const { result } = renderHook(() => useTolti())
    act(() => result.current[1]({ id: 'tv-1399', inCorso: '2026-12-02T21:00:00Z' }))
    expect(result.current[0]).toEqual({ 'tv-1399': '2026-12-02T21:00:00Z' })
    await waitFor(() => expect(account.salvati).toContainEqual({ 'tv-1399': '2026-12-02T21:00:00Z' }))
  })

  it('con l’account che non risponde (database indietro) resta almeno qui', async () => {
    account.rotto = true
    localStorage.setItem(CHIAVE_TOLTI, JSON.stringify({ a: '' }))
    const { result } = renderHook(() => useTolti())
    await new Promise((r) => setTimeout(r, 10))
    expect(result.current[0]).toEqual({ a: '' })
  })
})
