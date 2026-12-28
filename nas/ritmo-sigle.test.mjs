import { expect, it } from 'vitest'
import { accordo, brano, confiniAttendibili, ritmo, stessaCoda, testoFinale } from './ritmo-sigle.mjs'

it('non accetta uno stacco interno alla sigla o i titoli già in corso', () => {
  expect(confiniAttendibili([{cambio:82},{cambio:23,testo:[6,5]}],false)).toBe(false)
  expect(confiniAttendibili([{cambio:47},{cambio:25,testo:[0,0]}],false)).toBe(true)
  expect(confiniAttendibili([{testo:[8,15]}],true)).toBe(false)
  expect(confiniAttendibili([{testo:[1,16]}],true)).toBe(true)
})

it('riconosce variazioni comuni dopo prologhi diversi ed esclude il silenzio', () => {
  const musica = Int16Array.from({length:5120*23},(_,i)=>
    4000+3000*Math.sin(Math.floor(i/128)**2))
  const a=new Int16Array(5120*40), b=new Int16Array(a.length)
  a.set(musica,5120*3)
  b.set(musica.map(x=>x/2),5120*9)
  const m=brano(ritmo(a),ritmo(b))
  expect(m.da).toBeCloseTo(3,0)
  expect(m.a).toBeCloseTo(26,0)
  expect(brano(ritmo(a),ritmo(new Int16Array(a.length)))).toBeNull()
})

it('richiede due riscontri concordi, senza estendere il salto', () => {
  const a={da:55,a:84}
  expect(accordo(a,null,false,240)).toBeNull()
  expect(accordo(a,{da:55,a:80},false,240)).toBeNull()
  expect(accordo(a,{da:55.5,a:83.5},false,240)).toEqual({da:55.5,a:83.5})
  expect(accordo(a,a,true,90)).toEqual(a)
  expect(accordo(a,a,true,120)).toBeNull()
})

it('distingue i titoli brevi di Regular Show da loghi, testo fisso e scene interrotte', () => {
  const scena=Array(16).fill(0)
  const titoli=[113,69,60,161,131,165,155,155,126,104,134,145,114,84,85,105,97,104,152,90]
  expect(testoFinale([...scena,...titoli])).toBe(10)
  expect(testoFinale([...scena,...titoli.slice(0,12)])).toBeNull()
  expect(testoFinale([...scena,...Array(20).fill(100)])).toBeNull()
  expect(testoFinale([...scena,...titoli,0])).toBeNull()
  const x=Int8Array.from({length:720},(_,i)=>Math.sign(Math.sin(i*i)))
  expect(stessaCoda(x,x.slice(10),10)).toBe(true)
  expect(stessaCoda(x,new Int8Array(720),10)).toBe(false)
})
