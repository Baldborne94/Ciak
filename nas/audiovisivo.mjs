import { execFileSync } from 'node:child_process'
import { statSync } from 'node:fs'
import { impronta, leggiAudio, metadati } from './audio-sigle.mjs'

// Blocchi di due secondi a 10 Hz. Si ammette una breve pausa interna,
// mai una somma di spezzoni separati da scene diverse.
export function comune(x,y) {
  let best=null, massimo=0
  for(let d=180-y.length;d<=x.length-180;d++){
    let start=-1,end=0,score=0
    for(let i=Math.max(0,d);i+20<=Math.min(x.length,y.length+d);i+=20){
      let xy=0,xx=0,yy=0
      for(let j=i;j<i+20;j++)for(let k=0;k<8;k++){
        const a=x[j][k],b=y[j-d][k]
        xy+=a*b
        xx+=a*a
        yy+=b*b
      }
      const r=xx>5 && yy>5 ? xy/Math.sqrt(xx*yy) : 0
      if(r<0.24)continue
      if(start<0 || i-end>20){start=i;score=0}
      end=i+20
      score+=r
      if(end-start>=180 && score>massimo && score*20>0.32*(end-start)){
        best={da:start/10,a:end/10,delta:d/10}
        massimo=score
      }
    }
  }
  return best
}

// Due copie dello stesso montaggio anche con ricodifica, ma mai nero,
// cartelli immobili o fotogrammi di una scena diversa con la stessa musica.
export function immagini(x,y) {
  if(x.length!==24*144 || y.length!==x.length)return false
  let uguali=0,cambi=0
  for(let i=0;i<x.length;i+=144){
    let errore=0,moto=0
    for(let j=i;j<i+144;j++){
      errore+=Math.abs(x[j]-y[j])
      if(i)moto+=Math.abs(x[j]-x[j-144])
    }
    if(errore<144*16)uguali++
    if(moto>144*12)cambi++
  }
  return uguali>=18 && cambi>=6
}

function video(file,t) {
  return execFileSync('ffmpeg',['-nostdin','-v','error','-xerror','-threads','1',
    '-ss',String(t),'-i',file,'-t','12','-an','-sn','-vf','fps=2,scale=16:9,format=gray',
    '-f','rawvideo','pipe:1'],{timeout:45000,stdio:['ignore','pipe','ignore']})
}

const cache=new Map()
function traccia(file,fine){
  const {size,mtimeMs}=statSync(file)
  const key=JSON.stringify([file,size,mtimeMs,fine])
  if(!cache.has(key)){
    const {durata}=metadati(file)
    const n=fine?165:240,da=fine?durata-n:0
    if(cache.size>=24)cache.delete(cache.keys().next().value)
    cache.set(key,durata>=600?{da,n,x:impronta(leggiAudio(file,da,n))}:null)
  }
  return cache.get(key)
}

export function accordoAV(m,b,n,fine){
  if(Math.abs(m.da-b.da)>2 || Math.abs(m.a-b.a)>2)return null
  const da=Math.max(m.da,b.da),a=Math.min(m.a,b.a)
  if(a-da<18 || a-da>150)return null
  if(fine)return da>=3 && n-a<=40 && n-da>=22 ? {da} : null
  return a<n-2 ? {da,a} : null
}

export async function audiovisivo(file,altri,fine,attendi){
  const base=traccia(file,fine)
  if(!base)return null
  const precedenti=[]
  for(const f of [...new Set(altri)].filter(x=>x!==file).slice(0,4)){
    await attendi()
    const altra=traccia(f,fine)
    if(!altra)continue
    const m=comune(base.x,altra.x)
    if(!m)continue
    for(const b of precedenti){
      const s=accordoAV(m,b,base.n,fine)
      if(!s)continue
      const t=s.da+2
      await attendi()
      const x=video(file,base.da+t)
      if(!immagini(x,video(f,altra.da+t-m.delta)))continue
      await attendi()
      if(!immagini(x,video(b.file,b.offset+t-b.delta)))continue
      return fine?{da:base.da+s.da}:s
    }
    precedenti.push({...m,file:f,offset:altra.da})
  }
  return null
}
