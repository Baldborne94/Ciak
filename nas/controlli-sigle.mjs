import { execFileSync } from 'node:child_process'
import { allinea, leggiAudio, metadati } from './audio-sigle.mjs'
import { sequenza } from './indice-sigle.mjs'
import { codaAnimata, codaBreve, confiniAttendibili, ricorrenza } from './ritmo-sigle.mjs'
import { tempiFile } from '../src/lib/tempiFile.ts'
import { confermaTitoli } from './titoli-animati.mjs'
import { ricorrente } from './capitoli-ricorrenti.mjs'

export function mediana(valori) {
  const v = valori.filter(Number.isFinite).sort((a,b) => a-b)
  if (v.length < 4) return null
  return (v[Math.floor(v.length/2)] + v[Math.floor((v.length-1)/2)]) / 2
}

export function anomalie(dati, riferimento) {
  const esiti = []
  const { durata, inizio, finale } = dati
  if (!(Number.isFinite(durata) && durata > 0)) return ['Durata non valida']
  const validi = tempiFile(durata, [], dati)
  if (!inizio) esiti.push('Sigla assente')
  else if (!validi.inizio) esiti.push('Sigla non valida')
  else if (riferimento.inizio && Math.abs(inizio.a-inizio.da-riferimento.inizio) > Math.max(8, riferimento.inizio*0.25))
    esiti.push('Durata della sigla insolita')
  if (!finale) esiti.push('Coda assente')
  else if (!validi.finale || finale.da <= inizio?.a) esiti.push('Coda non valida')
  // Le ultime schermate dei distributori possono essere l'unica parte
  // su fondo nero di titoli animati molto più lunghi (Arcane).
  else if (dati.fonti?.finale === 'video' && durata > 900 && durata-finale.da <= 25)
    esiti.push('Coda video molto breve, possibili loghi finali')
  else if (riferimento.finale && Math.abs(durata-finale.da-riferimento.finale) > Math.max(15, riferimento.finale*0.4))
    esiti.push('Durata della coda insolita')
  if (dati.errori?.length) esiti.push('Errore di analisi')
  return esiti
}

// Si misurano entrambi i lati del taglio a 4 fps. Un cambio di scena
// da solo non distingue i titoli da una scena: non autorizza un salto.
export function confine(file, punto, durata) {
  const da = Math.max(0, punto-4)
  const dati = execFileSync('ffmpeg', ['-nostdin','-v','error','-xerror','-threads','1',
    '-ss',String(da),'-i',file,'-t',String(Math.min(durata,punto+4)-da),'-an','-sn',
    '-vf','fps=4,scale=160:90,format=gray','-f','rawvideo','pipe:1'],
    {timeout:45000,stdio:['ignore','pipe','ignore']})
  const pcm = leggiAudio(file,da,Math.min(durata,punto+4)-da)
  if (dati.length < 28800 || pcm.length < 10) throw Error('Campione incompleto')
  const centro = Math.round((punto-da)*4)
  const testo = [0,0]
  let cambio = 0
  for (let k=0;k+14400<=dati.length;k+=14400) {
    let neri=0, bordi=0, delta=0
    for (let i=k;i<k+14400;i++) {
      if (dati[i]<35) neri++
      if (dati[i]>100 && dati[i-1]<65) bordi++
      if (k) delta+=Math.abs(dati[i]-dati[i-14400])
    }
    const t = k/14400
    if (neri>12000 && bordi>16) testo[Number(t>=centro)]++
    if (Math.abs(t-centro)<=3) cambio=Math.max(cambio,Math.round(delta/14400))
  }
  const energia = campioni => campioni.length ? Math.round(10*Math.log10(1+campioni.reduce((s,x)=>s+x*x,0)/campioni.length)) : null
  const taglio = Math.round((punto-da)*5120)
  return { punto, cambio, testo, audio:[energia(pcm.subarray(0,taglio)),energia(pcm.subarray(taglio))] }
}

export function concordano(a,b,fine,med) {
  if (!a || !b || !med || Math.abs(a.da-b.da)>2 || Math.abs(a.a-b.a)>2) return false
  const lunghezza = fine ? 200-a.da : a.a-a.da
  return Math.abs(lunghezza-med) <= Math.max(3,med*0.12)
}

// Due confronti ulteriori, escludendo l'episodio già usato dalla scansione.
function confronti(file, durata, altri, fine, med) {
  if (altri.length < 2 || !med || durata < 600) return null
  const n = fine ? 200 : Math.min(550, Math.floor(durata*0.45))
  const da = fine ? durata-n : 0
  const audio = leggiAudio(file,da,n)
  const risultati = altri.slice(0,2).map(altro => {
    const d = metadati(altro).durata
    if (d < n) return null
    const s = sequenza(allinea(audio, leggiAudio(altro,fine ? d-n : 0,n)),fine)
    return s && s.a < n-1 ? s : null
  })
  const [a,b] = risultati
  if (!concordano(a,b,fine,med)) return null
  // Preferire un margine conservativo: non tagliare il dialogo.
  return fine ? {da:da+Math.max(a.da,b.da)} : {da:Math.max(a.da,b.da),a:Math.min(a.a,b.a)}
}

export function riesamina(file, dati, riferimento, altri) {
  const { durata, capitoli } = metadati(file)
  if (Math.abs(durata-dati.durata)>1) throw Error('Edizione diversa')
  const capitolo = tempiFile(durata,capitoli,null)
  const modifiche = {}, prove = {}, errori = []
  const motivi = anomalie(dati,riferimento)
  for (const campo of ['inizio','finale']) {
    const fine = campo==='finale'
    const sospetto = motivi.some(t=>t.toLowerCase().includes(fine?'coda':'sigla'))
    let candidato = capitolo[campo]
    let ritmo = false
    let fonte = 'capitolo'
    if (!candidato && sospetto && !['capitolo','TheIntroDB'].includes(dati.fonti?.[campo])) {
      try {
        if (!dati[campo]) candidato = ricorrente(file,{durata,capitoli},altri,fine)
        candidato ??= confronti(file,durata,altri,fine,riferimento[campo])
        if (!candidato && !dati[campo]) {
          candidato = (fine && (codaBreve(file,durata,altri) || codaAnimata(file,durata,altri))) ||
            ricorrenza(file,durata,altri,fine)
          ritmo = !!candidato
        }
        fonte = 'audio incrociato'
      } catch { errori.push('Confronto audio incompleto') }
    }
    const originale = tempiFile(durata,[],dati)[campo]
    const segmento = candidato ?? originale
    if (!segmento) continue
    try {
      prove[campo] = (fine ? [segmento.da] : [segmento.da,segmento.a]).map(t=>confine(file,t,durata))
      if (!candidato || JSON.stringify(candidato)===JSON.stringify(originale)) continue
      // Un marcatore audio richiede anche evidenza visiva sul confine.
      const limite = prove[campo].at(-1)
      const testoScuro = fine && limite.testo[1]>=8 && limite.testo[0]<4
      const animati = fine && !originale && fonte==='audio incrociato' && !testoScuro &&
        confermaTitoli(file,segmento.da,durata)
      if (ritmo && !confiniAttendibili(prove[campo],fine) && !animati) continue
      if (fonte !== 'capitolo' && limite.cambio<15 && !testoScuro && !animati) continue
      if (tempiFile(durata,[],{...dati,[campo]:candidato})[campo]) modifiche[campo]={ valore:candidato, fonte }
    } catch { errori.push(fine?'Campione coda incompleto':'Campione sigla incompleto') }
  }
  return { modifiche, prove, errori }
}
