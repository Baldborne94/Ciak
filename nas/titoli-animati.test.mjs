import { expect, it } from 'vitest'
import { musicaTitoli, titoliAnimati } from './titoli-animati.mjs'

it('richiede la musica in entrambe le metà, anche con edizioni sfalsate',()=>{
  const x=Int8Array.from({length:2200},(_,i)=>Math.sign(Math.sin(i*i)))
  const y=new Int8Array(2200)
  y.set(x.slice(1120,1360),300)
  expect(musicaTitoli(x,y,27.5)).toBe(false)
  y.set(x.slice(1360,1600),540)
  expect(musicaTitoli(x,y,27.5)).toBe(true)
})

// Righe sintetiche di glifi su uno sfondo di luminanza variabile.
function sequenza(tipo) {
  const dati=Buffer.alloc(40*14400)
  for (let t=10;t<40;t++) {
    const frame=dati.subarray(t*14400,(t+1)*14400)
    frame.fill(145+t%5)
    const y0=tipo==='scena'?64:20
    const passo=tipo==='logo'?0:Math.floor(t/2)%3
    for (let y=y0+passo;y<82;y+=6) {
      for (let x=30;x<130;x+=4) frame.fill(20,y*160+x,y*160+x+2)
    }
  }
  return dati
}

it('riconosce testo scuro che cambia su un fondo chiaro',()=>{
  expect(titoliAnimati(sequenza('titoli'))).toBe(5)
})

it('esclude pubblicità fisse, loghi brevi e scritte sotto una scena',()=>{
  expect(titoliAnimati(sequenza('logo'))).toBeNull()
  expect(titoliAnimati(sequenza('titoli').subarray(0,28*14400))).toBeNull()
  expect(titoliAnimati(sequenza('scena'))).toBeNull()
})
