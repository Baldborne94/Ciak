import { expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { anomalie, concordano, mediana } from './controlli-sigle.mjs'
import { stagioni, verifica } from './verifica-sigle.mjs'

it('segnala tempi impossibili e durate anomale solo con riferimenti sufficienti', () => {
  const d = {durata:1300, inizio:{da:1,a:18}, finale:{da:1315}}
  expect(mediana([30,31,32])).toBeNull()
  const inizio = mediana([35,36,37,120])
  expect(inizio).toBe(36.5)
  expect(anomalie(d,{inizio})).toEqual(['Durata della sigla insolita','Coda non valida'])
  expect(anomalie({...d, inizio:{da:120,a:5}},{})).toContain('Sigla non valida')
})

it('Arcane: non scambia automaticamente gli ultimi loghi per tutta la coda', () => {
  const dati = { durata:2406.762, inizio:{da:154.3,a:218.3}, finale:{da:2386.762}, fonti:{finale:'video'} }
  expect(anomalie(dati,{finale:24})).toEqual(['Coda video molto breve, possibili loghi finali'])
  expect(anomalie({...dati,fonti:{finale:'capitolo'}},{finale:24})).toEqual([])
})

it('due corrispondenze e la mediana devono concordare', () => {
  const a = {da:10,a:45}
  expect(concordano(a,{da:11,a:46},false,36)).toBe(true)
  expect(concordano(a,null,false,36)).toBe(false)
  expect(concordano(a,{da:11,a:50},false,36)).toBe(false)
  expect(concordano(a,a,false,90)).toBe(false)
  expect(concordano({da:170,a:198},{da:171,a:197},true,31)).toBe(true)
})

it('separa le stagioni, non conta gli orfani e non altera i JSON della scansione', async () => {
  const dir = mkdtempSync(join(tmpdir(),'ciak-verifica-'))
  try {
    const radice = join(dir,'Serie')
    mkdirSync(radice)
    const nome = 'Serie S01E01.mkv'
    const file = join(radice,nome)
    writeFileSync(file,'')
    writeFileSync(join(radice,'Serie S02E01.mkv'),'')
    expect(stagioni([radice])).toHaveLength(2)
    const raw = JSON.stringify({durata:1300,inizio:null,finale:{da:1200},
      versione:JSON.stringify([4,[[0,statSync(file).mtimeMs]]])})
    const id = createHash('sha256').update(nome).digest('hex')
    const sorgente = join(dir,id+'.json')
    writeFileSync(sorgente,raw)
    writeFileSync(join(dir,'orfano.json'),raw)
    expect(await verifica(dir,[radice],0)).toMatchObject({totale:2,analizzati:1,code:1,daVerificare:1})
    expect(readFileSync(sorgente,'utf8')).toBe(raw)
    expect(readFileSync(join(dir,'verifiche','stato.json'),'utf8')).not.toContain(nome)
    writeFileSync(file,'edizione diversa')
    expect((await verifica(dir,[radice],0)).errori).toBe(1)
  } finally { rmSync(dir,{recursive:true,force:true}) }
})
