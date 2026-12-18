import { expect, it } from 'vitest'
import { tempiFile } from './tempiFile'

it('completa un brano parziale solo quando gli attacchi coincidono', () => {
  const indice = {
    durata: 1435, inizio: { da: 111.4, a: 158.2 }, finale: null,
    fonti: { inizio: 'audio', finale: null },
  }
  const online = { inizio: { da: 111.035, a: 201 }, finale: { da: 1345 } }
  expect(tempiFile(1435, [], indice, online)).toEqual(online)
  online.inizio = { da: 0, a: 180 }
  expect(tempiFile(1435, [], indice, online).inizio).toEqual(indice.inizio)
})

it('Death Note: il capitolo successivo chiude la sigla, Preview non sposta la coda', () => {
  const capitoli = [{inizio:0,nome:'Opening'}, {inizio:85,nome:'A-part'}, {inizio:1286,nome:'Ending'}, {inizio:1356,nome:'Preview'}]
  expect(tempiFile(1377, capitoli, null)).toEqual({inizio:{da:0,a:85},finale:{da:1286}})
})

it('non usa intervalli impossibili, capitoli generici o tempi di un altro montaggio', () => {
  const capitoli = [{inizio:0,nome:'Opening'}, {inizio:740,nome:'Chapter 2'}, {inizio:1315,nome:'Ending'}]
  expect(tempiFile(1291, capitoli, {durata:1316,inizio:{da:0,a:90}, finale:{da:1200}})).toEqual({inizio:null,finale:null})
})
