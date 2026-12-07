import { useCallback, useState } from 'react'
import type { AzioneTasto } from './comandiLettore'
import {
  PASSO_SINCRONIA,
  indiceSottotitolo,
  leggiSpostamento,
  salvaSpostamento,
  leggiDimensioneSottotitoli,
  leggiLinguaSottotitoli,
  linguaTraccia,
  nomiSottotitoli,
  salvaDimensioneSottotitoli,
  salvaLinguaSottotitoli,
  siglaSottotitolo,
  type TracciaConLingua,
} from './sceltaSottotitoli'

// Quale sottotitolo si vede (-1: nessuno) e quanto grande: l'inglese finché
// non se ne sceglie un altro dal CC, poi la stessa lingua anche negli episodi
// e nei film dopo (vedi lib/sceltaSottotitoli).
export function useSceltaSottotitoli(tracce: TracciaConLingua[], videoId = '') {
  const [lingua, setLingua] = useState(leggiLinguaSottotitoli)
  const [toccato, setToccato] = useState<number | null>(null)
  const scelto = indiceSottotitolo(tracce, lingua, toccato)
  const scegli = useCallback(
    (indice: number) => {
      const nuova = indice < 0 || !tracce[indice] ? null : linguaTraccia(tracce[indice])
      setLingua(nuova)
      setToccato(indice < 0 ? null : indice)
      salvaLinguaSottotitoli(nuova)
    },
    [tracce],
  )
  // La sincronia di questo video (vedi lib/sceltaSottotitoli): `passi` di un
  // quarto di secondo, in più per ritardare; null la rimette a zero.
  const [spostamento, setSpostamento] = useState(() => leggiSpostamento(videoId))
  const sposta = useCallback(
    (passi: number | null) =>
      setSpostamento((prima) => {
        const dopo = passi === null ? 0 : Math.round((prima + passi * PASSO_SINCRONIA) * 100) / 100
        salvaSpostamento(videoId, dopo)
        return dopo
      }),
    [videoId],
  )
  // Uno spostamento preciso, in secondi (la sincronia automatica): sui passi
  // di G e H, perché da lì si possa ritoccare a mano.
  const imposta = useCallback(
    (secondi: number) => {
      const dopo = Math.round(secondi / PASSO_SINCRONIA) * PASSO_SINCRONIA
      salvaSpostamento(videoId, dopo)
      setSpostamento(dopo)
    },
    [videoId],
  )
  // Uno spostamento scritto a mano: com'è scritto (al centesimo), non sui
  // passi: chi scrive 1,3 vuole 1,3. G e H poi lo ritoccano da lì.
  const scrivi = useCallback(
    (secondi: number) => {
      const dopo = Math.round(secondi * 100) / 100
      salvaSpostamento(videoId, dopo)
      setSpostamento(dopo)
    },
    [videoId],
  )
  const [dimensione, setDimensione] = useState(leggiDimensioneSottotitoli)
  const cambiaDimensione = useCallback((i: number) => {
    setDimensione(i)
    salvaDimensioneSottotitoli(i)
  }, [])
  // Il pulsante CC (e il tasto C) passa al sottotitolo dopo, e dall'ultimo a nessuno.
  const prossimo = scelto + 1 >= tracce.length ? -1 : scelto + 1
  // I tasti dei sottotitoli: C passa al prossimo, G e H spostano quello in vista.
  const tasto = (azione: AzioneTasto) => {
    if (azione === 'sottotitoli' && tracce.length > 0) scegli(prossimo)
    else if ((azione === 'sottotitoliPrima' || azione === 'sottotitoliDopo') && scelto >= 0) sposta(azione === 'sottotitoliDopo' ? 1 : -1)
  }
  return {
    scelto,
    scegli,
    prossimo,
    tasto,
    nomi: nomiSottotitoli(tracce),
    sigla: siglaSottotitolo(tracce, scelto),
    dimensione,
    cambiaDimensione,
    spostamento,
    sposta,
    imposta,
    scrivi,
  }
}
