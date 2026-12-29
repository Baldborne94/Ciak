import { expect, it } from 'vitest'
import { intervallo, ricorrente, vicini } from './capitoli-ricorrenti.mjs'

const episodio=(tempi=[0,5,92,740,1370,1460,1470])=>({
  durata:1485,capitoli:tempi.map((inizio,i)=>({inizio,nome:'Chapter '+i}))
})
const ok=true
function prova(fine, risultati, altri=['b','c']) {
  return ricorrente('a',episodio(),altri,fine,(_,da,n)=>({length:n*5120}),()=>episodio(),()=>risultati.shift())
}

it('preferisce i vicini senza ripetere il confronto iniziale',()=>{
  expect(vicini(['a','b','c','d','e','f'],3)).toEqual(['c','b','f','a'])
  expect(vicini(['a','b','c','d'],3)).toEqual(['b','a'])
})
it('riconosce una coda prima delle anteprime e conserva il prologo',()=>{
  expect(prova(true,[ok,ok])).toEqual({da:1370})
  expect(prova(false,[ok,ok])).toEqual({da:5,a:92})
})

it('confronta davvero le impronte del capitolo e scarta una sola conferma',()=>{
  let seme=71
  const brano=Int16Array.from({length:90*5120},(_,i)=>{
    seme=(Math.imul(seme,1664525)+1013904223)>>>0
    return (seme>>16)*(0.55+0.4*Math.sin(Math.floor(i/512)**2))
  })
  const provaAudio=(terzo)=>ricorrente('a',episodio(),['b','c'],true,
    file=>file==='c'?terzo:brano,()=>episodio())
  expect(provaAudio(brano.map(n=>n/2))).toEqual({da:1370})
  expect(provaAudio(new Int16Array(brano.length))).toBeNull()
  expect(provaAudio(brano.slice(0,-5120))).toBeNull()
  expect(provaAudio(brano.slice().fill(0,5120*30,5120*50))).toBeNull()
  expect(provaAudio(brano.slice().reverse())).toBeNull()
  expect(provaAudio(brano.slice().copyWithin(0,5120*3))).toBeNull()
})
it('rifiuta duplicati, musica parziale, fuori sincrono e scene ambigue',()=>{
  expect(prova(true,[ok,ok],['a','b','b'])).toBeNull()
  expect(prova(true,[ok,false])).toBeNull()
  expect(intervallo(episodio([0,90,180]),false)).toBeNull()
  expect(intervallo(episodio([0,1200,1290]),true)).toBeNull()
})
