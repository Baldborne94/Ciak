import { leggiAudio, metadati } from './audio-sigle.mjs'
import { execFileSync } from 'node:child_process'
import { statSync } from 'node:fs'
import { cercaTitoli, musicaTitoli } from './titoli-animati.mjs'

// Variazioni di livello ogni 25 ms. La stessa musica può essere compressa
// diversamente tra episodi e non superare il confronto spettrale.
export function ritmo(pcm) {
  const segni = new Int8Array(Math.floor(pcm.length/128))
  let prima = 0
  for (let i=0; i<segni.length; i++) {
    let energia = 0
    for (let j=i*128; j<i*128+128; j++) energia += pcm[j]**2
    const livello = Math.round(10*Math.log10(1+energia/128))
    if (i && livello>20 && prima>20) segni[i] = Math.sign(livello-prima)
    prima = livello
  }
  return segni
}

export function brano(x,y) {
  let migliore = null, massimo = 65
  for (let d=600-y.length; d<=x.length-600; d++) {
    let da = Math.max(d,0), score = 0
    const fine = Math.min(x.length,y.length+d)
    for (let i=da; i<fine; i++) {
      score += x[i]*y[i-d]-0.25
      if (score<=0) { score=0; da=i+1 }
      if (score>massimo) {
        massimo=score
        migliore={da:da/40,a:(i+1)/40}
      }
    }
  }
  if (!migliore) return null
  const durata = migliore.a-migliore.da
  return durata>=15 && durata<=150 && massimo>=durata*3 && migliore.a<x.length/40-1 ? migliore : null
}

export function accordo(a,b,fine,n) {
  if (!a || !b || Math.abs(a.da-b.da)>1 || Math.abs(a.a-b.a)>1) return null
  const da=Math.max(a.da,b.da), termine=Math.min(a.a,b.a)
  if (termine-da<15) return null
  if (fine && (da<2 || termine<n-30 || n-da<25)) return null
  return {da,a:termine}
}

// Il verificatore termina dopo ogni lotto. Riusa le sole impronte del lotto.
const campioni = new Map()
function campione(file,fine,n) {
  const {size,mtimeMs} = statSync(file)
  const chiave = JSON.stringify([file,size,mtimeMs,fine,n])
  if (!campioni.has(chiave)) {
    const d = metadati(file).durata
    if (campioni.size>=64) campioni.delete(campioni.keys().next().value)
    campioni.set(chiave,d<600 ? null : ritmo(leggiAudio(file,fine?d-n:0,n)))
  }
  return campioni.get(chiave)
}

// Titoli scorrevoli molto brevi: almeno nove secondi di testo fitto e
// variabile fino alla fine. Una scritta statica o un logo non bastano.
export function testoFinale(bordi) {
  let i=bordi.length
  while (i>0 && bordi[i-1]>=45) i--
  const testo=bordi.slice(i)
  if (i<6 || testo.length<18 || bordi.slice(i-6,i).some(b=>b>=45)) return null
  if (testo.filter((b,j)=>j && Math.abs(b-testo[j-1])>=10).length<6) return null
  return testo.length/2
}

export function stessaCoda(x,y,secondi) {
  const n=Math.floor((secondi-1)*40)
  for (let d=-60;d<=60;d++) {
    let score=0
    for (let i=20;i<n+20;i++) score+=x[x.length-i]*(y[y.length-i+d]??0)
    if (score>n*0.22) return true
  }
  return false
}

export function confiniAttendibili(prove,fine) {
  const limite=prove.at(-1)
  if (fine) return limite.testo[1]>=8 && limite.testo[0]<4
  // Testo su entrambi i lati dello stacco: possibile taglio a metà sigla.
  return prove[0].cambio>=15 && limite.cambio>=15 && !limite.testo.every(n=>n>=4)
}

export function codaBreve(file,durata,altri) {
  if (durata<600 || altri.length<2) return null
  const dati=execFileSync('ffmpeg',['-nostdin','-v','error','-xerror','-threads','1',
    '-ss',String(durata-18),'-i',file,'-t','18','-an','-sn',
    '-vf','fps=2,scale=160:90,format=gray','-f','rawvideo','pipe:1'],
    {timeout:45000,stdio:['ignore','pipe','ignore']})
  const bordi=[]
  for (let k=0;k+14400<=dati.length;k+=14400) {
    let scuri=0, transizioni=0
    for (let i=k;i<k+14400;i++) {
      if (dati[i]<35) scuri++
      if (i>k && dati[i]>100 && dati[i-1]<65) transizioni++
    }
    bordi.push(scuri>12000 ? transizioni : 0)
  }
  if (Math.abs(bordi.length-36)>1) return null
  const secondi=testoFinale(bordi)
  if (!secondi) return null
  const x=campione(file,true,18)
  let conferme=0
  for (const altro of altri.slice(0,9)) {
    const y=campione(altro,true,18)
    if (x && y && stessaCoda(x,y,secondi) && ++conferme===2) return {da:durata-secondi}
  }
  return null
}

// Solo per marcatori mancanti. Richiede due riscontri indipendenti e
// lascia al verificatore il controllo visivo prima di pubblicare.
export function codaAnimata(file,durata,altri) {
  if (durata<600 || altri.length<2) return null
  const secondi=cercaTitoli(file,durata)
  if (!secondi) return null
  const x=campione(file,true,55)
  let conferme=0
  for (const altro of altri.slice(0,10)) {
    const y=campione(altro,true,55)
    if (x && y && musicaTitoli(x,y,secondi) && ++conferme===2) return {da:durata-secondi}
  }
  return null
}

export function ricorrenza(file,durata,altri,fine) {
  if (durata<600 || altri.length<2) return null
  const n = fine ? 90 : 240
  const da = fine ? durata-n : 0
  const x = campione(file,fine,n)
  if (!x) return null
  const trovati=[]
  for (const altro of altri.slice(0,6)) {
    const y = campione(altro,fine,n)
    if (!y) continue
    const m=brano(x,y)
    if (!m) continue
    for (const t of trovati) {
      const comune = accordo(m,t,fine,n)
      if (comune) return fine ? {da:da+comune.da} : comune
    }
    trovati.push(m)
  }
  return null
}
