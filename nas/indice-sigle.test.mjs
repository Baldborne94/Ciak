import { expect, it } from 'vitest'
import { allinea, decodificaAudio } from './audio-sigle.mjs'
import { codaVideo, gruppi, indicizza, sequenza } from './indice-sigle.mjs'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

it('recupera pacchetti isolati solo se la durata audio rimane attendibile', () => {
  const errore = Object.assign(new Error('decodifica'), {status:183})
  const prova = secondi => decodificaAudio(100, opzioni => {
    if (opzioni.includes('-xerror')) throw errore
    expect(opzioni).toContain('-max_error_rate')
    return Buffer.alloc(secondi*10240)
  })
  expect(prova(99.46875).length).toBe(99.46875*10240)
  expect(()=>prova(96)).toThrow()
  expect(()=>prova(104)).toThrow()
  let tentativi = 0
  expect(()=>decodificaAudio(10,()=>{ tentativi++; throw new Error('timeout') })).toThrow('timeout')
  expect(tentativi).toBe(1)
})

it('esclude gli extra nascosti di UGREEN e il cestino dal confronto', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ciak-gruppi-'))
  try {
    for (const nome of ['.extra', '#recycle', 'Serie']) {
      mkdirSync(join(dir, nome))
      writeFileSync(join(dir, nome, 'S01E01.mkv'), '')
    }
    expect([...gruppi(dir)]).toEqual([[join(dir, 'Serie', 'S01E01.mkv')]])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

it('conserva la coda integrata anche quando TheIntroDB non risponde più', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ciak-indice-'))
  try {
    const nome = 'test.mkv'
    const file = join(dir,nome)
    writeFileSync(file,'')
    const hash = createHash('sha256').update(nome).digest('hex')
    const versione = JSON.stringify([4,[[0,statSync(file).mtimeMs]]])
    writeFileSync(join(dir,hash+'.json'),JSON.stringify({
      versione, durata:1435, inizio:{da:111.4,a:158.2}, finale:null,
      fonti:{inizio:'audio',finale:null}, errori:[],
    }))
    const online = {inizio:{da:111.035,a:201},finale:{da:1345.015}}
    indicizza(dir,file,null,online)
    expect(indicizza(dir,file,null)).toMatchObject(online)
  } finally {
    rmSync(dir,{recursive:true,force:true})
  }
})

it('riconosce una sequenza comune anche con prologhi, volumi e fase diversi', () => {
  const brano = Int16Array.from({ length: 5120*30 }, (_,i) =>
    Math.sin(i*0.12 + Math.sin(i*0.001)) * (12000 + 11000*Math.sin(i*i*1e-8)))
  const a = new Int16Array(5120*50), b = new Int16Array(a.length)
  a.set(brano,5120*5)
  b.set(brano.map(x=>x/2),5120*11+256)
  const s = sequenza(allinea(a,b))
  expect(s.da).toBeCloseTo(5,0)
  expect(s.a).toBeCloseTo(35,0)
  expect(sequenza(allinea(a,new Int16Array(a.length)))).toBeNull()
})

it('scarta loghi, testo isolato, silenzio e brani troncati in coda', () => {
  expect(sequenza({da:0,a:8,score:40})).toBeNull()
  expect(sequenza({da:0,a:155,score:120},true)).toBeNull()
  const f = Array(480).fill(false)
  f.fill(true,455)
  expect(codaVideo(f,1000,[])).toBeNull()
  f.fill(true,400)
  expect(codaVideo(f,1000,[{inizio:958}])).toEqual({da:958})
})
