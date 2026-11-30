import { describe, it, expect } from 'vitest'
import { nitidezzaPer } from './salaNegozio'

describe('nitidezzaPer', () => {
  it('sul monitor del PC gli scaffali si disegnano al doppio; su telefoni e tablet, già fitti, alla misura vera', () => {
    expect(nitidezzaPer(1)).toBe(2)
    expect(nitidezzaPer(1.5)).toBe(2)
    expect(nitidezzaPer(2)).toBe(1)
    expect(nitidezzaPer(2.625)).toBe(1)
    expect(nitidezzaPer(3)).toBe(1)
  })
})
