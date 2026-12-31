import { it,expect } from 'vitest'
import { comune, immagini, accordoAV } from './audiovisivo.mjs'
import { completaAV, occupato } from './verifica-sigle.mjs'

it('integra solo i tempi mancanti dopo il controllo del carico e dello stacco',async()=>{
  const r={file:'a',altri:['b','c'],dati:{durata:1200}}
  const esito={modifiche:{inizio:{valore:{da:5,a:75}}},prove:{},errori:[]}
  let controlli=0
  const cerca=(_,altri,fine)=>{
    expect(fine).toBe(true)
    return {da:1150}
  }
  await completaAV(r,esito,cerca,()=>controlli++,()=>({cambio:20}))
  expect(controlli).toBe(2)
  expect(esito.modifiche.finale.valore.da).toBe(1150)
  expect(esito.modifiche.inizio.valore.a).toBe(75)
  expect(occupato(()=> '3.2')).toBe(true)
  expect(occupato(p=>p.endsWith('meminfo')?'MemAvailable: 600000 kB':'0')).toBe(true)
})

it('allinea due prologhi diversi e ignora il silenzio',()=>{
  const musica=Array.from({length:300},(_,j)=>Array.from({length:8},(_,k)=>Math.sin((j*8+k)**2)))
  const vuoto=Array(40).fill(Array(8).fill(0))
  expect(comune([...vuoto,...musica],musica)).toEqual({da:4,a:34,delta:4})
  expect(comune([...vuoto,...musica],Array(340).fill(vuoto[0]))).toBeNull()
})
it('esclude loghi, sequenze troncate e tempi discordanti',()=>{
  const m={da:120,a:155}
  expect(accordoAV(m,{da:121,a:154},165,true)).toEqual({da:121})
  expect(accordoAV(m,{da:110,a:155},165,true)).toBeNull()
  expect(accordoAV(m,m,155,false)).toBeNull()
  expect(accordoAV(m,m,230,true)).toBeNull()
  expect(accordoAV(m,m,240,false)).toEqual(m)
})
it('richiede immagini comuni in movimento',()=>{
  const x=Uint8Array.from({length:3456},(_,i)=>Math.floor(i/144)*39%256)
  expect(immagini(x,x.map(v=>Math.max(0,v-5)))).toBe(true)
  expect(immagini(x,x.slice().reverse())).toBe(false)
  expect(immagini(x,x.slice(144))).toBe(false)
  const nero=new Uint8Array(x.length)
  expect(immagini(nero,nero)).toBe(false)
})
