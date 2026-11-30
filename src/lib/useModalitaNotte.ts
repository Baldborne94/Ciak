import { useCallback, useEffect, useState } from 'react'
import { usePersistedState } from './usePersistedState'
import { logFailure } from './logFailure'
import { CHIAVE_NOTTE, giaCollegato, instrada, sorgenteElaborabile, type ContestoAudio } from './modalitaNotte'

// Un contesto solo per tutta l'app: un elemento collegato a un contesto non
// passa più a un altro, e i browser ne permettono pochi.
let contesto: AudioContext | null = null
export function contestoAudio(): AudioContext | null {
  if (contesto) return contesto
  const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!C) return null
  contesto = new C()
  return contesto
}

// La modalità notte del lettore (vedi modalitaNotte.ts) sull'elemento che
// suona: il video, o l'<audio> della lingua scelta. È una scelta ricordata.
// `conCors`: la sorgente è di un'altra origine ma il lettore la può
// richiedere col CORS (il file diretto del server di casa), e allora la
// modalità si può accendere: chiesto così, il suono si elabora.
//
// Un contesto audio nato senza un gesto resta sospeso, e un elemento
// collegato a un contesto sospeso tace: si collega solo a contesto acceso, e
// si prova a riaccenderlo quando il film riparte.
export function useModalitaNotte(elemento: HTMLMediaElement | null, conCors = false) {
  const [attiva, setAttiva] = usePersistedState(CHIAVE_NOTTE, false)
  const [elaborabile, setElaborabile] = useState(false)

  useEffect(() => {
    if (!elemento) return setElaborabile(false)
    const leggi = () =>
      setElaborabile(sorgenteElaborabile(elemento.currentSrc || elemento.src, window.location.origin) || elemento.crossOrigin === 'anonymous')
    leggi()
    elemento.addEventListener('loadstart', leggi)
    elemento.addEventListener('loadedmetadata', leggi)
    return () => {
      elemento.removeEventListener('loadstart', leggi)
      elemento.removeEventListener('loadedmetadata', leggi)
    }
  }, [elemento])

  useEffect(() => {
    if (!elemento || !elaborabile) return
    // Mai acceso su questo elemento: spento non serve toccarlo.
    if (!attiva && !giaCollegato(elemento)) return
    const ctx = contestoAudio()
    if (!ctx) return
    const applica = () => {
      if (ctx.state === 'running') instrada(ctx as unknown as ContestoAudio, elemento, attiva)
    }
    const riaccendi = () => {
      if (ctx.state === 'running') return applica()
      ctx.resume().then(applica, logFailure('Modalità notte'))
    }
    riaccendi()
    ctx.addEventListener('statechange', applica)
    elemento.addEventListener('play', riaccendi)
    return () => {
      ctx.removeEventListener('statechange', applica)
      elemento.removeEventListener('play', riaccendi)
    }
  }, [elemento, elaborabile, attiva])

  const alterna = useCallback(() => setAttiva((a) => !a), [setAttiva])
  return { attiva, disponibile: elaborabile || conCors, alterna }
}
