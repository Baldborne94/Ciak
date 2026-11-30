import { useEffect, useState } from 'react'

// Scarica in anticipo delle immagini (le locandine all'ingresso della
// Cineteca) e dice quando sono pronte: entrando, gli scaffali sono già pieni
// invece di riempirsi una copertina alla volta. Un'immagine che non arriva
// non ferma le altre, e dopo `massimo` ms si dice pronto comunque.
export function usePrecaricaImmagini(urls: string[], attivo: boolean, massimo = 2500): boolean {
  const [pronte, setPronte] = useState(false)
  const chiave = attivo ? urls.join('|') : null
  useEffect(() => {
    if (chiave === null) return
    const elenco = chiave ? chiave.split('|') : []
    if (elenco.length === 0) {
      setPronte(true)
      return
    }
    let vivo = true
    const fatto = () => {
      if (vivo) setPronte(true)
    }
    const scadenza = window.setTimeout(fatto, massimo)
    Promise.all(
      elenco.map(
        (url) =>
          new Promise<void>((ok) => {
            const img = new Image()
            img.onload = img.onerror = () => ok()
            img.src = url
          }),
      ),
    ).then(fatto)
    return () => {
      vivo = false
      window.clearTimeout(scadenza)
    }
  }, [chiave, massimo])
  return pronte
}
