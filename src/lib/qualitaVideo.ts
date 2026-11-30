// La qualità di un video dal nome del file: «Alien.1979.2160p.HDR.mkv» è un
// 4K HDR. Le release la scrivono sempre nel nome, e prepara-ciak la lascia;
// leggerla da lì costa niente, invece di aprire centinaia di file. Serve al
// bollino sulle copertine e a scegliere quale tenere fra due doppioni.

export type Risoluzione = '4K' | '1080p' | '720p' | 'SD'

export interface Qualita {
  risoluzione: Risoluzione | null
  hdr: boolean
}

// Le parole come stanno nei nomi: separate da punti, trattini, spazi, parentesi.
const parole = (nome: string) => nome.toLowerCase().replace(/\.[a-z0-9]{2,4}$/, '').split(/[^a-z0-9]+/)

export function qualitaDaNome(nome: string): Qualita {
  const p = parole(nome)
  const ha = (...v: string[]) => v.some((x) => p.includes(x))
  const risoluzione: Risoluzione | null = ha('2160p', '4k', 'uhd')
    ? '4K'
    : ha('1080p', '1080i')
      ? '1080p'
      : ha('720p')
        ? '720p'
        : ha('576p', '480p', 'dvdrip', 'sd')
          ? 'SD'
          : null
  return { risoluzione, hdr: ha('hdr', 'hdr10', 'dv', 'dolbyvision') || /dolby[^a-z]?vision/i.test(nome) }
}

// Il bollino da mostrare: «4K», «HD» (1080p e 720p sono entrambi alta
// definizione: la differenza interessa solo fra due doppioni), «HDR» accanto.
export function bollinoQualita(q: Qualita): string | null {
  const r = q.risoluzione === '4K' ? '4K' : q.risoluzione === '1080p' || q.risoluzione === '720p' ? 'HD' : null
  return [r, q.hdr ? 'HDR' : null].filter(Boolean).join(' ') || null
}

// Per ordinare: più alto è meglio. Senza risoluzione scritta non si sa: vale
// come SD, così un file che la dice vince su uno che tace.
export function pesoQualita(q: Qualita): number {
  return { '4K': 4, '1080p': 3, '720p': 2, SD: 1 }[q.risoluzione ?? 'SD'] * 2 + (q.hdr ? 1 : 0)
}
