import { createHash, randomUUID } from 'node:crypto'
import { basename, join, resolve } from 'node:path'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { allinea, fotogrammi, leggiAudio, metadati } from './audio-sigle.mjs'
import { tempiFile } from '../src/lib/tempiFile.ts'

// Almeno 15 secondi di testo quasi continuo, vicino alla fine. Un logo
// o una schermata nera non bastano. Se c'è, usa il taglio del capitolo.
export function codaVideo(frames, durata, capitoli) {
  for (let i=0; i<=frames.length-30; i++) {
    if (!frames[i] || frames.slice(i,i+30).filter(Boolean).length<24) continue
    if (!frames.slice(-100).some(Boolean)) continue
    const t = Math.max(0,durata-240) + i/2
    const vicino = capitoli.find(c=>c.inizio<=t+1 && c.inizio>=t-5)
    return { da: vicino?.inizio ?? t }
  }
  return null
}

export function sequenza(m, fine=false) {
  const durata = m.a-m.da
  if (!(durata >= 15 && durata <= 180 && m.score >= 18 && m.score/durata >= (fine ? 0.65 : 1))) return null
  if (fine && (m.da < 2 || m.a < 140)) return null
  return { da:m.da, a:m.a }
}

function audio(file, altro, d, d2, fine, capitoli) {
  const n = Math.min(fine ? 200 : 550, Math.floor(Math.min(d,d2)*0.45))
  const a = leggiAudio(file, fine ? d-n : 0, n)
  const b = leggiAudio(altro, fine ? d2-n : 0, n)
  const m = allinea(a,b)
  // Anche una coda breve è utilizzabile quando due fonti concordano:
  // l'ultimo capitolo e il brano comune, non il solo logo del produttore.
  const ultimo = capitoli.at(-1)?.inizio
  if (fine && m.score>=15 && m.a-m.da>=12 && m.da>0 && m.a>=n-15 &&
      ultimo>=d-90 && Math.abs(ultimo-(d-n+m.da))<2) return {da:ultimo}
  const s = sequenza(m,fine)
  if (!s || (!fine && s.a>=n-1)) return null
  return fine ? {da:d-n+s.da} : s
}

export function analizza(file, altro) {
  const { durata, capitoli } = metadati(file)
  const tempi = tempiFile(durata,capitoli,null)
  const fonti = { inizio: tempi.inizio && 'capitolo', finale: tempi.finale && 'capitolo' }
  const errori = []
  function prova(campo,fonte,calcola) {
    if (tempi[campo]) return
    try {
      const risultato = calcola()
      if (risultato) {
        tempi[campo] = risultato
        fonti[campo] = fonte
      }
    } catch (e) { errori.push([campo,fonte,e.code ?? 'lettura']) }
  }
  let d2
  if (altro && altro !== file) {
    for (const campo of ['inizio','finale']) prova(campo,'audio',()=>{
      d2 ??= metadati(altro).durata
      return audio(file,altro,durata,d2,campo==='finale',capitoli)
    })
  }
  prova('finale','video',()=>codaVideo(fotogrammi(file,Math.max(0,durata-240)),durata,capitoli))
  // Se la musica sfuma a ridosso di un taglio, la scena ricomincia al
  // taglio. Non estendere un salto a un capitolo lontano.
  if (fonti.inizio==='audio') {
    const s = tempi.inizio
    const fine = capitoli.find(c=>Math.abs(c.inizio-s.a)<=4)
    if (fine) s.a = fine.inizio
    const inizio = capitoli.find(c=>c.inizio<=s.da && s.da-c.inizio<=7)
    if (inizio) s.da = inizio.inizio
  }
  return { durata, ...tempiFile(durata,capitoli,{durata,...tempi}), fonti, errori }
}

export function indicizza(cartella,file,altro,online=null) {
  const hash = createHash('sha256').update(basename(file).normalize()).digest('hex')
  const destinazione = join(cartella,hash+'.json')
  const firma = [file,altro].filter(Boolean).map(f=>{
    const s = statSync(f)
    return [s.size,s.mtimeMs]
  })
  const versione = JSON.stringify([4,firma])
  let risultato
  if (existsSync(destinazione)) {
    const prima = JSON.parse(readFileSync(destinazione,'utf8'))
    if (prima.versione===versione && !prima.errori.length) risultato = prima
  }
  if (risultato && !online) return risultato
  risultato ??= { versione, ...analizza(file,altro) }
  if (online) {
    const integrati = tempiFile(risultato.durata,[],risultato,online)
    for (const campo of ['inizio','finale']) {
      if (integrati[campo] && (!risultato[campo] ||
          (campo==='inizio' && integrati.inizio.a !== risultato.inizio.a))) {
        risultato.fonti[campo] = 'TheIntroDB'
        risultato[campo] = integrati[campo]
      }
    }
  }
  mkdirSync(cartella,{recursive:true})
  const tmp = destinazione+'.'+randomUUID()+'.tmp'
  writeFileSync(tmp,JSON.stringify(risultato),{flag:'wx'})
  renameSync(tmp,destinazione)
  return risultato
}

// Una cartella per serie o stagione. Mai attraversare collegamenti simbolici.
export function* gruppi(dir) {
  const episodi = []
  for (const voce of readdirSync(dir,{withFileTypes:true})) {
    if (voce.name.startsWith('.') || voce.name === '#recycle') continue
    const file = join(dir,voce.name)
    if (voce.isDirectory() && !/^(extra|featurette|sample|trailer)s?$/i.test(voce.name)) yield* gruppi(file)
    if (voce.isFile() && /\.(mkv|mp4|avi|m4v|webm)$/i.test(voce.name)) episodi.push(file)
  }
  if (episodi.length) yield episodi.sort((a,b)=>a.localeCompare(b,'it',{numeric:true}))
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const [indice,...radici] = process.argv.slice(2)
  if (!radici.length) throw Error('Specificare cartella indice e cartelle delle serie')
  const serie = radici.flatMap(dir=>[...gruppi(dir)])
  const nomi = new Set(), doppi = new Set()
  for (const file of serie.flat()) {
    const nome = basename(file).normalize()
    if (nomi.has(nome)) doppi.add(nome)
    nomi.add(nome)
  }
  let totale=0, errori=0
  for (const files of serie) for (const [i,file] of files.entries()) {
    if (doppi.has(basename(file).normalize())) continue
    try {
      const dati = indicizza(indice,file,files[i+1] ?? files[i-1])
      totale++
      if (dati.errori.length) errori++
    } catch { errori++ }
  }
  console.log({totale,errori,nomiAmbigui:doppi.size})
  if (errori) process.exitCode=1
}
