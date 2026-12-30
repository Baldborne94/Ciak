import { logFailure } from '../logFailure'
import * as T from 'three'

export function tela(w: number, h: number, dipingi: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  dipingi(canvas.getContext('2d')!)
  const m = new T.CanvasTexture(canvas)
  m.colorSpace = T.SRGBColorSpace
  m.anisotropy = 4
  return m
}

export function insegna(testo: string, fondo: string, colore: string, neon = false) {
  return tela(1024, 192, (c) => {
    c.fillStyle = fondo
    c.fillRect(0, 0, 1024, 192)
    c.fillStyle = colore
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'italic 900 126px Arial, sans-serif'
    if (neon) {
      c.shadowColor = '#ff1242'
      c.shadowBlur = 34
      for (let i = 0; i < 5; i++) c.fillText(testo, 512, 102, 932)
      c.shadowBlur = 9
      c.fillStyle = '#fff4da'
    } else {
      c.fillRect(0, 8, 1024, 5)
      c.fillRect(0, 178, 1024, 5)
    }
    c.fillText(testo, 512, 102, 932)
  })
}

let finiture: HTMLImageElement | undefined
export async function caricaFiniture() {
  if (finiture) return
  const img = new Image()
  img.src = '/corsia-materiali.webp'
  try {
    await img.decode()
    finiture = img
  } catch (e) {
    logFailure('Materiali corsia, uso le superfici procedurali')(e)
  }
}
export function superficie(tipo: 'moquette' | 'legno' | 'soffitto') {
  let seme = 1997
  const rnd = () => (seme = (seme * 16807) % 2147483647) / 2147483647
  const m = tela(512, 512, (c) => {
    if (finiture && tipo !== 'soffitto') {
      const h = finiture.height / 2
      c.drawImage(finiture, 0, (tipo === 'legno' ? 0 : h) + 3, finiture.width, h - 6, 0, 0, 512, 512)
      return
    }
    c.fillStyle = { moquette: '#282348', legno: '#a06841', soffitto: '#b3afa1' }[tipo]
    c.fillRect(0, 0, 512, 512)
    if (tipo === 'legno') {
      for (let i = 0; i < 450; i++) {
        c.fillStyle = rnd() > 0.5 ? '#461d1033' : '#f5bc8033'
        c.fillRect(rnd() * 600 - 300, rnd() * 512, 500, 1 + rnd() * 3)
      }
    } else if (tipo === 'moquette') {
      for (let j = 0; j < 90; j++) {
        c.save()
        c.translate(rnd() * 512, rnd() * 512)
        c.rotate(rnd() * 6)
        c.strokeStyle = ['#a44461', '#338596', '#ce9555', '#595694'][j % 4]
        c.lineWidth = 2 + rnd() * 3
        c.beginPath()
        if (j % 3 === 0) c.arc(0, 0, 8, 0, 5)
        else {
          c.moveTo(-9, 0)
          c.lineTo(0, -5)
          c.lineTo(9, 4)
        }
        c.stroke()
        c.restore()
      }
    } else {
      c.strokeStyle = '#514941'
      c.lineWidth = 9
      c.strokeRect(0, 0, 512, 512)
      c.strokeStyle = '#e7e1d6'
      c.lineWidth = 3
      c.strokeRect(6, 6, 500, 500)
    }
    const img = c.getImageData(0, 0, 512, 512)
    for (let i = 0; i < img.data.length; i += 4) {
      const grano = (rnd() - 0.5) * (tipo === 'moquette' ? 45 : 23)
      for (let k = 0; k < 3; k++) img.data[i + k] += grano
    }
    c.putImageData(img, 0, 0)
  })
  m.wrapS = m.wrapT = T.MirroredRepeatWrapping
  if (tipo === 'moquette') m.repeat.set(5, 9)
  if (tipo === 'soffitto') m.repeat.set(9, 18)
  return m
}

export function alone() {
  return tela(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#ffffffaa')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
