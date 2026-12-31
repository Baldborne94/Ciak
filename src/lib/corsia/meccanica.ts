import { logFailure } from '../logFailure'

// Il rumore del motore e gli scatti sono sintetizzati solo dopo il gesto dell'utente.
export function meccanica(disco = false) {
  if (!window.AudioContext) return
  try {
    const audio = new AudioContext()
    const via = audio.currentTime
    const dati = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
    const campioni = dati.getChannelData(0)
    for (let i = 0; i < campioni.length; i++) campioni[i] = Math.random() * 2 - 1
    function rumore(tempo: number, durata: number, hz: number, volume: number) {
      const sorgente = audio.createBufferSource(),
        filtro = audio.createBiquadFilter(),
        g = audio.createGain()
      sorgente.buffer = dati
      sorgente.loop = true
      filtro.type = 'bandpass'
      filtro.frequency.value = hz
      const t = via + tempo
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(volume, t + 0.008)
      g.gain.exponentialRampToValueAtTime(0.0001, t + durata)
      sorgente.connect(filtro).connect(g).connect(audio.destination)
      sorgente.start(t)
      sorgente.stop(t + durata)
    }
    rumore(0.16, 0.16, 2200, 0.19)
    rumore(0.91, 0.18, 510, 0.24)
    if (disco) {
      rumore(2.12, 0.8, 550, 0.12)
      rumore(3.62, 0.12, 1300, 0.16)
      rumore(3.69, 1, 440, 0.12)
      rumore(4.68, 0.22, 720, 0.16)
    } else {
      rumore(2.98, 0.2, 850, 0.24)
      rumore(3.21, 1.56, 380, 0.12)
      rumore(4.68, 0.22, 720, 0.26)
      rumore(4.79, 0.11, 1600, 0.13)
      rumore(5.85, 0.85, 3600, 0.06)
    }
    return () => {
      void audio.close().catch(logFailure('Chiusura suoni del videoregistratore'))
    }
  } catch (e) {
    logFailure('Suoni del videoregistratore')(e)
  }
}
