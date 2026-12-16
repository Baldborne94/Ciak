import { useState } from 'react'

// Le righe fuori schermo vengono smontate: l'apertura appartiene alla pagina.
export function useGruppiAperti() {
  const [aperti, setAperti] = useState(() => new Set<string>())
  function imposta(chiave: string, aperto: boolean) {
    setAperti((prima) => {
      const dopo = new Set(prima)
      if (aperto) dopo.add(chiave)
      else dopo.delete(chiave)
      return dopo
    })
  }
  return [aperti, imposta] as const
}
