import { describe, it, expect } from 'vitest'
import { diStagione, stagioneDi } from './stagioneCineteca'

describe('stagioneDi', () => {
  it('Halloween dal primo ottobre ai morti, Natale dal primo dicembre all’Epifania', () => {
    expect(stagioneDi('2026-09-30')).toBeNull()
    expect(stagioneDi('2026-10-01')?.id).toBe('halloween')
    expect(stagioneDi('2026-10-31')?.id).toBe('halloween')
    expect(stagioneDi('2026-11-02')?.id).toBe('halloween')
    expect(stagioneDi('2026-11-03')).toBeNull()
    expect(stagioneDi('2026-11-30')).toBeNull()
    expect(stagioneDi('2026-12-01')?.id).toBe('natale')
    expect(stagioneDi('2027-01-06')?.id).toBe('natale')
    expect(stagioneDi('2027-01-07')).toBeNull()
  })
})

describe('diStagione', () => {
  const halloween = stagioneDi('2026-10-31')!
  const natale = stagioneDi('2026-12-25')!
  it('a Halloween gli horror e ciò che parla di Halloween', () => {
    expect(diStagione({ generi: [27], parole: [] }, halloween)).toBe(true)
    expect(diStagione({ generi: [16], parole: ['halloween'] }, halloween)).toBe(true)
    expect(diStagione({ generi: [35] }, halloween)).toBe(false)
  })
  it('a Natale ciò che parla di Natale, non gli horror', () => {
    expect(diStagione({ generi: [35], parole: ['christmas'] }, natale)).toBe(true)
    expect(diStagione({ generi: [16], parole: ['santa claus'] }, natale)).toBe(true)
    expect(diStagione({ generi: [27], parole: [] }, natale)).toBe(false)
  })
})
