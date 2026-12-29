import { execFileSync } from 'node:child_process'

// Luminanza 160×90 a 2 fps. Le lettere chiare e scure generano coppie
// di bordi opposti ravvicinati anche quando lo sfondo cambia colore.
function righe(frame) {
  const profilo = new Uint8Array(90)
  for (let y=5; y<82; y++) {
    let segno=0, ultimo=-10
    for (let x=6; x<154; x++) {
      const i=y*160+x
      const salto=frame[i]-frame[i-1]
      if (Math.abs(salto)<45) continue
      if (x-ultimo<=3 && segno*salto<0) profilo[y]++
      segno=salto
      ultimo=x
    }
  }
  return profilo
}

function testo(p) {
  const dense=[]
  for (let y=5; y<82; y++) if (p[y]>=9) dense.push(y)
  return dense.length>=6 && dense[0]<50 && dense.at(-1)-dense[0]>=15
}

// La proposta visiva va sempre confermata con altri due episodi.
// Scarta sottotitoli in basso, cartelli fissi e loghi brevi. Richiede
// una transizione verso testo persistente e più cambi di impaginazione.
export function titoliAnimati(dati) {
  const profili=[]
  for (let i=0; i+14400<=dati.length; i+=14400) {
    profili.push(righe(dati.subarray(i,i+14400)))
  }
  const visibili=profili.map(testo)
  for (let i=6; i<=profili.length-24; i++) {
    if (!visibili[i] || visibili.slice(i-6,i).filter(Boolean).length>1) continue
    const blocco=visibili.slice(i,i+24)
    if (blocco.filter(Boolean).length<20 || !blocco.slice(-3).some(Boolean)) continue
    let cambi=0
    for (let j=i+1; j<i+24; j++) {
      if (!visibili[j] || !visibili[j-1]) continue
      const delta=profili[j].reduce((s,n,y)=>s+Math.abs(n-profili[j-1][y]),0)
      if (delta>=80) cambi++
    }
    if (cambi>=6) return i/2
  }
  return null
}

// Confronta dodici secondi subito dopo lo stacco. Un jingle finale
// di pochi secondi non deve confermare il brano precedente.
export function musicaTitoli(x,y,secondi) {
  const inizio=x.length-Math.round(secondi*40)+20
  if (inizio<0 || inizio+480>x.length) return false
  for (let j=0;j<=y.length-480;j++) {
    let prima=0, seconda=0
    for (let i=0;i<240;i++) {
      prima+=x[inizio+i]*y[j+i]
      seconda+=x[inizio+240+i]*y[j+240+i]
    }
    if (prima>40 && seconda>40 && prima+seconda>110) return true
  }
  return false
}

export function cercaTitoli(file,durata) {
  const dati=execFileSync('ffmpeg',['-nostdin','-v','error','-xerror','-threads','1',
    '-ss',String(durata-55),'-i',file,'-t','55','-an','-sn',
    '-vf','fps=2,scale=160:90,format=gray','-f','rawvideo','pipe:1'],
    {timeout:90000,maxBuffer:2*1024*1024,stdio:['ignore','pipe','ignore']})
  if (Math.abs(dati.length/14400-110)>1) return null
  const punto=titoliAnimati(dati)
  return punto!==null && punto<=38 ? 55-punto : null
}

export function confermaTitoli(file,da,durata) {
  if (da<6 || durata-da<17) return false
  const dati=execFileSync('ffmpeg',['-nostdin','-v','error','-xerror','-threads','1',
    '-ss',String(da-5),'-i',file,'-t','22','-an','-sn',
    '-vf','fps=2,scale=160:90,format=gray','-f','rawvideo','pipe:1'],
    {timeout:60000,stdio:['ignore','pipe','ignore']})
  const punto=titoliAnimati(dati)
  return punto!==null && Math.abs(punto-5)<=1
}
