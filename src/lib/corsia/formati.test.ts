import { expect, it } from 'vitest'
import { formato, ritaglio } from './formati'
it('conserva i margini anche sull’ultima cella di un atlante pieno', () => {
  for (const righe of [1, 2, 12, 24]) {
    const { y, h } = ritaglio(righe - 1, righe)
    expect(h * righe).toBeCloseTo(0.96)
    expect(y * righe).toBeCloseTo(0.02)
  }
})
it('rispetta il supporto prima dell’epoca e non interpreta la risoluzione come anno', () => {
  expect(formato('Alien (1979) Blu-Ray.mkv', 1979)).toBe('Blu-ray')
  expect(formato('DVD-Rip 2018', 2018)).toBe('DVD')
  expect(formato('VHSRip', 2018)).toBe('VHS')
  expect(formato('Film', 1996)).toBe('VHS')
  expect(formato('Serie', 1997)).toBe('DVD')
  expect(formato('Serie', 2005)).toBe('DVD')
  expect(formato('Serie', 2006)).toBe('Blu-ray')
  expect(formato('1080p')).toBe('VHS')
})
