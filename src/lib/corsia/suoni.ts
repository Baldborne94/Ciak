import { logFailure } from '../logFailure'

// Il rumore cambia distanza e direzione insieme all'ascoltatore nella corsia.
export function suoniNegozio() {
  const audio = new AudioContext()
  const master = audio.createGain()
  master.gain.value = 0.45
  master.connect(audio.destination)
  const dati = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
  const campioni = dati.getChannelData(0)
  for (let i = 0; i < campioni.length; i++) campioni[i] = Math.random() * 2 - 1
  function sorgente(x: number, y: number, z: number) {
    const p = new PannerNode(audio, {
      panningModel: 'equalpower',
      positionX: x,
      positionY: y,
      positionZ: z,
      refDistance: 1.2,
    })
    p.connect(master)
    return p
  }
  const vetro = sorgente(0, 1.4, 6)
  const pioggia = audio.createBufferSource()
  pioggia.buffer = dati
  pioggia.loop = true
  const filtro = audio.createBiquadFilter()
  filtro.frequency.value = 2200
  const g = audio.createGain()
  g.gain.value = 0.065
  pioggia.connect(filtro).connect(g).connect(vetro)
  pioggia.start()
  const neon = audio.createOscillator()
  neon.frequency.value = 100
  const volume = audio.createGain()
  volume.gain.value = 0.018
  neon.connect(volume).connect(sorgente(0.5, 3, -2))
  neon.start()
  function colpo(hz: number, durata: number, livello: number, dest: AudioNode) {
    const o = audio.createBufferSource(),
      f = audio.createBiquadFilter(),
      v = audio.createGain()
    const t = audio.currentTime
    o.buffer = dati
    f.type = 'bandpass'
    f.frequency.value = hz
    v.gain.setValueAtTime(livello, t)
    v.gain.exponentialRampToValueAtTime(0.0001, t + durata)
    o.connect(f).connect(v).connect(dest)
    o.start()
    o.stop(t + durata)
  }
  let vicino = false
  function campanello() {
    const t = audio.currentTime
    for (const hz of [1680, 2590, 3750]) {
      const o = audio.createOscillator(),
        v = audio.createGain()
      o.frequency.value = hz
      v.gain.setValueAtTime(0.034, t)
      v.gain.exponentialRampToValueAtTime(0.0001, t + 0.72)
      o.connect(v).connect(vetro)
      o.start(t)
      o.stop(t + 0.75)
    }
  }
  let distanza = 0,
    lato = 1
  const pan = audio.createStereoPanner()
  pan.connect(master)
  function visibile() {
    if (audio.state === 'closed') return
    void (document.hidden ? audio.suspend() : audio.resume()).catch(logFailure('Audio ambientale'))
  }
  document.addEventListener('visibilitychange', visibile)
  visibile()
  return {
    aggiorna(x: number, z: number, a: number, metri: number) {
      const o = audio.listener
      o.positionX.value = x
      o.positionY.value = 1.51
      o.positionZ.value = z
      o.forwardX.value = -Math.sin(a)
      o.forwardZ.value = -Math.cos(a)
      if (!vicino && z > 5.3 && Math.abs(x) < 0.65) {
        if (metri > 0) campanello()
        vicino = true
      }
      if (z < 4.8) vicino = false
      distanza += metri
      if (distanza >= 0.61) {
        distanza -= 0.61
        lato *= -1
        pan.pan.value = lato * 0.24
        colpo(180, 0.2, 0.6, pan)
        colpo(950, 0.12, 0.08, pan)
      }
    },
    prendi() {
      colpo(2300, 0.12, 0.24, master)
    },
    chiudi() {
      document.removeEventListener('visibilitychange', visibile)
      void audio.close().catch(logFailure('Chiusura audio del negozio'))
    },
  }
}
