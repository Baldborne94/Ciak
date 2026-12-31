import { createHash, randomUUID } from 'node:crypto'
import { basename, join, resolve } from 'node:path'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { gruppi } from './indice-sigle.mjs'
import { vicini } from './capitoli-ricorrenti.mjs'
import { anomalie, mediana, riesamina, confine } from './controlli-sigle.mjs'
import { audiovisivo } from './audiovisivo.mjs'
import { tempiFile } from '../src/lib/tempiFile.ts'
import { confiniAttendibili } from './ritmo-sigle.mjs'
import { confermaTitoli } from './titoli-animati.mjs'
import { setTimeout as pausa } from 'node:timers/promises'

const hash = valore => createHash('sha256').update(valore).digest('hex')
const chiave = file => hash(basename(file).normalize())

function pubblica(file, dati) {
  const temp = file+'.'+randomUUID()+'.tmp'
  writeFileSync(temp, JSON.stringify(dati), { flag:'wx', mode:0o644 })
  renameSync(temp,file)
}

// Una cartella può contenere più stagioni. Non confrontare S01 con S02.
export function stagioni(radici) {
  const elenco = []
  for (const dir of radici) for (const gruppo of gruppi(dir)) {
    const serie = new Map()
    for (const file of gruppo) {
      const match = basename(file).match(/^(.*?)\bs(\d{1,3})[ ._-]*e\d+/i)
      const nome = match ? match[1].toLowerCase()+':'+match[2] : ''
      if (!serie.has(nome)) serie.set(nome,[])
      serie.get(nome).push(file)
    }
    elenco.push(...serie.values())
  }
  return elenco
}

export function occupato(leggi=path=>readFileSync(path,'utf8')) {
  const pressione=tipo=>existsSync('/proc/pressure/'+tipo)
    ? Number(leggi('/proc/pressure/'+tipo).match(/full avg10=([\d.]+)/)?.[1]) : 0
  return parseFloat(leggi('/proc/loadavg'))>=2.7 ||
    Number(leggi('/proc/meminfo').match(/MemAvailable:\s+(\d+)/)?.[1])<800000 ||
    pressione('io')>8 || pressione('memory')>4
}

async function attendi(){
  if(process.platform!=='linux')return
  while(occupato()) await pausa(30000)
}

export async function completaAV(r,esito,cerca=audiovisivo,verificaCarico=attendi,misura=confine){
  const {file,dati,altri}=r
  if(dati.durata<600 || altri.length<2 || esito.errori.length || dati.errori?.length)return
  for(const campo of ['inizio','finale']){
    if(dati[campo] || esito.modifiche[campo])continue
    const fine=campo==='finale'
    await verificaCarico()
    const m=await cerca(file,altri,fine,verificaCarico)
    if(!m || !tempiFile(dati.durata,[],{...dati,[campo]:m})[campo])continue
    await verificaCarico()
    const prove=(fine?[m.da]:[m.da,m.a]).map(t=>misura(file,t,dati.durata))
    if(!fine && m.da>2 && prove[0].cambio<15)continue
    if(prove.at(-1).cambio<15 && !(fine && (confiniAttendibili(prove,true)||confermaTitoli(file,m.da,dati.durata))))continue
    esito.prove[campo]=prove
    esito.modifiche[campo]={fonte:'audio incrociato',valore:m}
  }
}

export async function verifica(indice, radici, limite=6) {
  const cartella = join(indice,'verifiche')
  mkdirSync(cartella,{recursive:true, mode:0o755})
  const tutte = stagioni(radici)
  const frequenza = new Map()
  for (const file of tutte.flat()) frequenza.set(chiave(file),(frequenza.get(chiave(file))??0)+1)
  const stato = { totale:tutte.flat().length, analizzati:0, sigle:0, code:0, entrambi:0,
    errori:0, ambigui:0, campioni:0, corretti:0, riesaminati:0, ultimo:0, dettagli:[] }
  const campioni = [], sospetti = []
  const righe = []
  for (const stagione of tutte) {
    const presenti = []
    for (const [pos,file] of stagione.entries()) {
      const id = chiave(file)
      if (frequenza.get(id)>1) { stato.ambigui++; continue }
      const sorgente = join(indice,id+'.json')
      if (!existsSync(sorgente)) continue
      stato.analizzati++
      try {
        const raw = readFileSync(sorgente)
        const dati = JSON.parse(raw)
        const versione = JSON.parse(dati.versione)
        const [size,mtime] = versione[1][0]
        const info = statSync(file)
        if (size!==info.size || Math.abs(mtime-info.mtimeMs)>1) throw Error('File cambiato')
        stato.ultimo = Math.max(stato.ultimo,statSync(sorgente).mtimeMs)
        const dest = join(cartella,id+'.json')
        const firma = hash(raw)
        const copia = existsSync(dest) ? JSON.parse(readFileSync(dest,'utf8')) : null
        presenti.push({id,file,pos,dati,dest,firma,copia:copia?.firma===firma ? copia : null})
      } catch {
        stato.errori++
        stato.dettagli.push({id,motivi:['Indice non valido o file cambiato'],campione:false,corretto:false})
      }
    }
    const riferimento = {
      inizio: mediana(presenti.map(({dati:d})=>d.inizio?.a-d.inizio?.da)),
      finale: mediana(presenti.map(({dati:d})=>d.durata-d.finale?.da)),
    }
    for (const [i,r] of presenti.entries()) {
      r.riferimento = riferimento
      righe.push(r)
      const motivi = anomalie(r.dati,riferimento)
      const pronto = presenti.length>=4
      const nuovaRegola = motivi.some(t=>t.startsWith('Coda video molto breve')) && !r.copia?.controlloLoghi
      if (r.copia && !nuovaRegola && (!pronto || r.copia.pronto || !motivi.length)) continue
      r.altri = vicini(stagione,r.pos)
      r.pronto = pronto
      // Un caso completo per stagione e controlli mirati sulle anomalie.
      if (motivi.length) sospetti.push(r)
      else if (i===presenti.findIndex(p=>p.dati.inizio && p.dati.finale)) campioni.push(r)
    }
  }
  const coda = []
  while (campioni.length || sospetti.length) {
    coda.push(...campioni.splice(0,1),...sospetti.splice(0,2))
  }
  for (const r of coda.slice(0,limite)) {
    let esito
    try { esito = riesamina(r.file,r.dati,r.riferimento,r.altri) }
    catch { esito = {modifiche:{}, prove:{}, errori:['File da ricontrollare']} }
    // Conservare le correzioni già confermate se la stagione si amplia.
    for(const [campo,m] of Object.entries(r.copia?.modifiche??{})){
      esito.modifiche[campo]=m
      esito.prove[campo]=r.copia.prove[campo]
    }
    try { await completaAV(r,esito) }
    catch { esito.errori.push('Confronto audiovisivo incompleto') }
    if(hash(readFileSync(join(indice,r.id+'.json')))!==r.firma)continue
    r.copia = {firma:r.firma,pronto:r.pronto,controlloLoghi:true,quando:Date.now(),...esito}
    pubblica(r.dest,r.copia)
  }
  for (const r of righe) {
    const d = {...r.dati, fonti:{...r.dati.fonti}}
    const correzioni = Object.entries(r.copia?.modifiche ?? {})
    for (const [campo, modifica] of correzioni) {
      d[campo] = modifica.valore
      d.fonti[campo] = modifica.fonte
    }
    const campione = Object.keys(r.copia?.prove ?? {}).length>0
    const corretto = correzioni.length>0
    const motivi = [...anomalie(d,r.riferimento),...new Set(r.copia?.errori ?? [])]
    const fineSigla = r.copia?.prove?.inizio?.[1]
    const codaVideo = r.copia?.prove?.finale?.[0]
    if (fineSigla && fineSigla.cambio<8 && d.fonti?.inizio==='audio' && !r.copia.modifiche.inizio)
      motivi.push('Fine sigla senza stacco visibile')
    if (codaVideo && codaVideo.testo[1]<4 && d.fonti?.finale==='video')
      motivi.push('Titoli poco visibili sulla coda')
    if (r.copia) stato.riesaminati++
    if (campione) stato.campioni++
    if (corretto) stato.corretti++
    if (d.inizio) stato.sigle++
    if (d.finale) stato.code++
    if (d.inizio && d.finale) stato.entrambi++
    if (d.errori?.length || r.copia?.errori.length) stato.errori++
    if (motivi.length || campione || corretto) stato.dettagli.push({
      id:r.id, motivi, campione, corretto, inizio:d.inizio, finale:d.finale,
      corrette:correzioni.map(([campo])=>campo),
    })
  }
  stato.inAttesa = Math.max(0,coda.length-limite)
  stato.daVerificare = stato.dettagli.filter(r=>r.motivi.length).length
  stato.aggiornato = Date.now()
  pubblica(join(cartella,'stato.json'),stato)
  const {dettagli,...contatori} = stato
  return contatori
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const [indice,...radici] = process.argv.slice(2)
  if (!radici.length) throw Error('Indicare indice e cartelle della videoteca')
  console.log(await verifica(indice,radici,Number(process.env.CIAK_CAMPIONI ?? 6)))
}
