import { execFileSync } from 'node:child_process'

// Un flusso danneggiato può generare migliaia di righe per episodio.
// Ferma la singola analisi e lascia che l'indice ne conti l'errore.
const input = ['-v', 'error', '-xerror', '-nostdin']
const stdio = ['ignore', 'pipe', 'ignore']

// Energia in otto bande tramite trasformata di Haar. Si confrontano le
// variazioni fra finestre da 100 ms per tollerare livelli di volume diversi.
export function impronta(pcm) {
  const traccia = []
  let prima
  for (let k = 0; k + 512 <= pcm.length; k += 512) {
    const x = Float64Array.from(pcm.subarray(k, k + 512))
    const bande = []
    for (let n = 512; n >= 4; n /= 2) {
      let energia = 0
      for (let i = 0; i < n; i += 2) {
        energia += (x[i] - x[i+1]) ** 2
        x[i/2] = (x[i] + x[i+1]) / 2
      }
      bande.push(Math.log(1 + energia / n))
    }
    if (prima) traccia.push(bande.map((v,i) => Math.tanh(v - prima[i])))
    prima = bande
  }
  return traccia
}

// Cerca una sequenza continua anche se i prologhi hanno lunghezze diverse.
// Le pause comuni non danno punti. Non unire spezzoni separati da dialoghi.
export function confronta(a,b) {
  let best = { score: 0 }
  for (let d = 100-b.length; d <= a.length-100; d++) {
    let start = Math.max(0,d), score = 0, picco = 0, ultimo = start
    const end = Math.min(a.length,b.length+d)
    for (let i=start; i<end; i++) {
      const x=a[i], y=b[i-d]
      let dot=0
      for (let j=0;j<8;j++) dot+=x[j]*y[j]
      score += dot/8 - 0.105
      if (score>picco) {
        picco=score
        ultimo=i
        if (score>best.score) best={score,da:start/10,a:(i+2)/10,scarto:d/10}
      }
      if (score<=0 || i-ultimo>25) {
        score=picco=0
        start=ultimo=i+1
      }
    }
  }
  return best
}

// Un pacchetto AAC o AC3 illeggibile può fermare una traccia altrimenti
// utilizzabile. Non riprovare timeout, segnali o errori di avvio.
export function decodificaAudio(durata, esegui) {
  try { return esegui(input) }
  catch (errore) {
    if (!(errore.status > 0) || errore.code || errore.signal) throw errore
    const pcm = esegui(['-v','error','-nostdin','-max_error_rate','0.02'])
    // Mono a 5120 Hz, 16 bit. Un buco esteso sposterebbe i marcatori.
    if (!pcm.length || Math.abs(pcm.length/10240-durata)>Math.min(0.6,durata*0.02)) throw errore
    return pcm
  }
}

export function leggiAudio(file, da, durata) {
  const dati = decodificaAudio(durata, opzioni => execFileSync('ffmpeg',[...opzioni,'-threads','1','-ss',String(da),'-i',file,
    '-t',String(durata),'-map','0:a:0','-ac','1','-ar','5120','-f','s16le','pipe:1'],
    { stdio, timeout: 120000, maxBuffer: 8*1024*1024 }))
  return new Int16Array(dati.buffer,dati.byteOffset,dati.length/2)
}

// Gli attacchi possono cadere fra due finestre. Si sfasa solo la seconda
// traccia: nessuna nuova lettura del file né ulteriore decodifica.
export function allinea(pcm, altro) {
  const a = impronta(pcm)
  let migliore = {score:0}
  for (const offset of [0,256,128,384]) {
    const m = confronta(a,impronta(altro.subarray(offset)))
    if (m.score > migliore.score) migliore = m
  }
  return migliore
}

export function metadati(file) {
  const info = JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
    'format=duration:chapter=start_time:chapter_tags=title','-of','json',file],{stdio,timeout:30000}))
  const durata = Number(info.format.duration)
  if (!(durata>0 && Number.isFinite(durata))) throw Error('Durata sconosciuta')
  const capitoli = info.chapters.map(c=>({inizio:Number(c.start_time),nome:c.tags?.title ?? ''}))
  return {durata,capitoli}
}

// Campionamento della coda a due fotogrammi al secondo. Cerchiamo testo
// chiaro su fondo uniforme con molte transizioni orizzontali, non il nero.
export function fotogrammi(file, da) {
  const dati = execFileSync('ffmpeg',[...input,'-threads','2','-ss',String(da),'-i',file,
    '-t','240','-an','-sn','-vf','fps=2,scale=256:144,format=gray','-f','rawvideo','pipe:1'],
    { stdio, timeout: 240000, maxBuffer: 20*1024*1024 })
  const esiti = []
  for (let k=0;k+36864<=dati.length;k+=36864) {
    let nero=0, bianco=0, bordi=0
    for (let i=k;i<k+36864;i++) {
      if (dati[i]<35) nero++
      if (dati[i]>145) bianco++
      if (dati[i]>100 && dati[i-1]<65) bordi++
    }
    esiti.push(nero>31000 && bianco>35 && bianco<3600 && bordi>32)
  }
  return esiti
}
