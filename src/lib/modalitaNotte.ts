// La modalità notte: un compressore fra il film e le casse. Le voci basse
// salgono, le esplosioni scendono, e non serve più tenere il telecomando in
// mano per alzare nei dialoghi e abbassare negli spari (che è il guaio di ogni
// film guardato a volume basso, con qualcuno che dorme di là).
//
// Il suono passa dal Web Audio solo se il browser lo lascia leggere: un video
// di un'altra origine senza CORS (il file diretto dal server di casa) dà al
// compressore solo silenzio, e il film resterebbe muto. Lì la modalità non si
// accende, e lo si dice.

export const CHIAVE_NOTTE = 'ciak:modalita-notte'

// Una compressione forte, come il «night mode» dei sintoampli: da -30 dB in su
// tutto si schiaccia di 8 a 1, e il guadagno dopo riporta le voci al volume
// di prima.
export const COMPRESSORE = { threshold: -30, knee: 24, ratio: 8, attack: 0.003, release: 0.25 } as const
export const GUADAGNO = 2

// Il file del disco (un blob) e ciò che viene dalla stessa origine si possono
// elaborare; il resto no.
export function sorgenteElaborabile(src: string | null | undefined, origine: string): boolean {
  if (!src) return false
  if (src.startsWith('blob:')) return true
  try {
    return new URL(src, origine).origin === origine
  } catch {
    return false
  }
}

// Il minimo del Web Audio che serve: così si prova con oggetti finti.
export interface Nodo {
  connect(destinazione: Nodo): unknown
  disconnect(): void
}
export interface ContestoAudio {
  destination: Nodo
  createMediaElementSource(el: HTMLMediaElement): Nodo
  createDynamicsCompressor(): Nodo & { [k in keyof typeof COMPRESSORE]: { value: number } }
  createGain(): Nodo & { gain: { value: number } }
  createAnalyser(): Nodo & { fftSize: number }
}

interface Catena {
  sorgente: Nodo
  // L'orecchio della sincronia automatica dei sottotitoli (vedi
  // sincroniaAutomatica.ts): sta sempre in catena, e lascia passare il suono
  // com'è.
  analizzatore: Nodo & { fftSize: number }
  compressore: Nodo
  guadagno: Nodo
}

// Un elemento si collega al Web Audio una volta sola nella sua vita (una
// seconda volta il browser lancia un errore): la catena si ricorda, e
// accendere o spegnere vuol dire solo cambiare i collegamenti.
const catene = new WeakMap<HTMLMediaElement, Catena>()

export function giaCollegato(el: HTMLMediaElement): boolean {
  return catene.has(el)
}

// L'analizzatore di un elemento già collegato (null se non lo è).
export function analizzatoreDi(el: HTMLMediaElement): Nodo | null {
  return catene.get(el)?.analizzatore ?? null
}

// Collegato com'è (con la modalità notte accesa o spenta), o collegato ora
// senza: per ascoltarlo senza cambiare come suona.
export function assicuraCollegato(ctx: ContestoAudio, el: HTMLMediaElement): Nodo {
  if (!catene.has(el)) instrada(ctx, el, false)
  return catene.get(el)!.analizzatore
}

export function instrada(ctx: ContestoAudio, el: HTMLMediaElement, notte: boolean): void {
  let c = catene.get(el)
  if (!c) {
    const compressore = ctx.createDynamicsCompressor()
    for (const [k, v] of Object.entries(COMPRESSORE) as [keyof typeof COMPRESSORE, number][]) compressore[k].value = v
    const guadagno = ctx.createGain()
    guadagno.gain.value = GUADAGNO
    const analizzatore = ctx.createAnalyser()
    analizzatore.fftSize = 2048
    c = { sorgente: ctx.createMediaElementSource(el), analizzatore, compressore, guadagno }
    catene.set(el, c)
  }
  c.sorgente.disconnect()
  c.analizzatore.disconnect()
  c.compressore.disconnect()
  c.guadagno.disconnect()
  c.sorgente.connect(c.analizzatore)
  if (notte) {
    c.analizzatore.connect(c.compressore)
    c.compressore.connect(c.guadagno)
    c.guadagno.connect(ctx.destination)
  } else {
    c.analizzatore.connect(ctx.destination)
  }
}
