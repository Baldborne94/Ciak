// Telefono o tablet: niente mouse, si tocca. Lì un tocco sul video lo ferma e
// lo fa ripartire, e nella Cineteca compare la levetta.
export function suTouch(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(hover: none) and (pointer: coarse)').matches
}
