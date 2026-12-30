// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useSceltaSottotitoli } from './useSceltaSottotitoli'
import { leggiLinguaSottotitoli } from './sceltaSottotitoli'

it('con sole tracce PGS parte senza conversione e C passa da una traccia alla successiva', () => {
  const prima = vi.fn()
  const tracce = [
    { indice: 0, lingua: 'eng', forzato: false },
    { indice: 7, lingua: 'eng', forzato: true },
  ]
  const lingua = leggiLinguaSottotitoli()
  const { result } = renderHook(() => useSceltaSottotitoli([], 'film', tracce, prima))
  expect(result.current.scelto).toBe(-1)
  expect(result.current.pgs).toBeNull()
  act(() => result.current.tasto('sottotitoli'))
  expect(result.current.pgs).toBe(0)
  expect(result.current.sigla).toBe('PGS')
  act(() => result.current.tasto('sottotitoliDopo'))
  expect(result.current.spostamento).toBe(0)
  act(() => result.current.tasto('sottotitoli'))
  expect(result.current.pgs).toBe(7)
  expect(leggiLinguaSottotitoli()).toBe(lingua)
  act(() => result.current.tasto('sottotitoli'))
  expect(result.current.scelto).toBe(-1)
  expect(result.current.pgs).toBeNull()
  expect(prima).toHaveBeenCalledTimes(3)
})
