import { describe, it, expect } from 'vitest'
import { filmDaCercare, stagioneDaCartella } from './sottotitoli'
import { chiaveSerie } from './videoteca'
import { VERSIONE_RICONOSCIMENTO } from './riconoscimento'

// Quando Ciak impara a leggere meglio i nomi, i file rimasti senza titolo si
// riprovano una volta: lo decide VERSIONE_RICONOSCIMENTO. Se la regola cambia
// e il numero no, i file già provati restano senza titolo, e sembra che la
// correzione non funzioni (è successo con «Mashle S01»).
//
// Qui un campione di nomi veri e come vengono letti, riassunto in
// un'impronta legata alla versione. Se l'impronta cambia, le regole sono
// cambiate: alza VERSIONE_RICONOSCIMENTO (col suo commento) e copia qui la
// nuova impronta e la nuova versione. Mai la sola impronta: una versione già
// arrivata sui dispositivi non riprova più nessun file.

const CAMPIONE: [string, string | null, string | null][] = [
  ['Gangs.Of.New.York.2002.REMASTERED.2002.1080p.mp4', 'Gangs of New York REMASTERED (2002) [1080p]', null],
  ['Song.of.the.Sea.2014.1080p.mp4', 'Song of the Sea (2014) [1080p]', null],
  ['01 Rainforest Shmainforest.mp4', 'Season 03', 'South Park'],
  ['South Park S03E06.mp4', 'Season 03', 'South Park Season 1 to 26 Mp4 1080p'],
  ['Shingeki no Kyojin - S01E04 - Night of the Graduation Ceremony.mp4', 'Shingeki no Kyojin [10bits x265]', null],
  ["Shingeki no Kyojin - OADE01 - Ilse's Notebook.mp4", 'OADs', 'Shingeki no Kyojin [10bits x265]'],
  ['Shingeki no Kyojin - S01E13.5 - Since That Day.mp4', 'Shingeki no Kyojin [10bits x265]', null],
  ['[SubsPlease] Frieren - 05 (1080p) [ABCD1234].mkv', null, null],
  ['06 Transformers Bumblebee - Action 2018 Eng Rus Multi-Subs 1080p [H264-mp4].mp4', 'Transformers Complete Movie Collection', null],
  ['1940 - Pinocchio.mp4', 'Classici Disney', null],
  ['110 Big Top Bunny.mp4', 'Looney Tunes Season 1', null],
  ['Elements.of.Chernobyl.Episode.3.Open.Wide.O.Earth.mp4', 'Elements of Chernobyl', null],
  ["[DB]Cowboy Bebop Knockin' on Heaven's Door _-_(Dual Audio_10bit_BD1080p_x265).mkv", 'Cowboy Bebop', null],
  ['Band Of Brothers Part 6 Bastogne (1080p x265 Joy).mkv', 'Band of Brothers (1080p x265 HQ Joy)', null],
  ['Death Note - 01.mkv', 'Death Note (TV Series 2006–2007)', null],
  ['The Accountants.mp4', 'Webisodes', 'The Office'],
  ['Golden Kamuy - S01E13.mkv', 'Golden Kamuy S2', null],
  ['Mashle - S01E01.mkv', 'Mashle S01', null],
  ['The.Amazing.World.of.Gumball.S03E03E04.The.Coach_The.Joy.1080p.WEB-DL.AAC2.0.H.264-iT00NZ.mkv', 'The.Amazing.World.of.Gumball.S03.1080p.WEB-DL.AAC2.0.H.264-iT00NZ', null],
  ['Making of.mkv', 'DVD Extras Special Features', 'The Amazing World of Gumball'],
  ['Common.Side.Effects S01 1080p AMZN WEB-DL DDP5 1 HEVC-YELLO.mkv', 'Common Side Effects S01 1080p AMZN WEB-DL DDP5 1 HEVC-YELLO', null],
  ['Harry.Potter.and.the.Deathly.Hallows.Part.1.2010.1080p.mkv', 'Harry Potter and the Deathly Hallows', null],
  ['Star.Wars.Episode.4.A.New.Hope.1977.1080p.mkv', null, null],
  ['Memories (1995) - 02 - Stink Bomb.mkv', 'Memories (1995)', null],
  ["Looney Tunes Bugs Bunny E01 Elmer's Candid Camera (1940).mkv", 'Looney Tunes Bugs Bunny 80th Anniversary Collection (1930-2020)', null],
  ["Robot Chicken S03X01 Robot Chicken's Half-Assed Christmas Special.mkv", 'Season 3', 'Robot Chicken'],
  ['Robot Chicken S01E18X01 Adultizzle Swizzle.mkv', 'Season 1', 'Robot Chicken'],
  ['061033DVD I Like Mountain Music MM.mkv', '1933', null],
  ['1933 - 111833DVD Buddy\'s Beer Garden LT.mkv', '1933', null],
  ['[Judas] Golden Kamuy - S05E01v2.mkv', '[Judas] Golden Kamuy (Season 05) [1080p][HEVC x265 10bit][Dual-Audio][Multi-Subs]', 'Golden Kamuy'],
]

const CARTELLE = ['Season 03', 'S01', 'OADs', 'Speicals', 'Special Forces', 'DVD Extras Special Features', 'Shorts & Specials', 'Extra Ordinary (2019)', 'Serie TV', 'Se7en (1995)', 'Extras.Sujaidr', 'Extra.Ordinary']

// Un hash corto e stabile (FNV-1a): basta a dire «è cambiato qualcosa».
function impronta(testo: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < testo.length; i++) {
    h ^= testo.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

describe('versione del riconoscimento', () => {
  it('le regole di lettura dei nomi e la versione cambiano insieme', () => {
    const letture = JSON.stringify([
      CAMPIONE.map(([nome, cartella, serie]) => [filmDaCercare(nome, cartella, serie), chiaveSerie({ name: nome, cartella, serie })]),
      CARTELLE.map(stagioneDaCartella),
    ])
    expect(
      { versione: VERSIONE_RICONOSCIMENTO, impronta: impronta(letture) },
      'Le regole di lettura dei nomi sono cambiate: alza VERSIONE_RICONOSCIMENTO in src/lib/riconoscimento.ts (col suo commento), poi copia qui la nuova versione e la nuova impronta.',
    ).toEqual({ versione: 23, impronta: 'b78096d6' })
  })
})
