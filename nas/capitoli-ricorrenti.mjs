import { impronta, leggiAudio, metadati } from './audio-sigle.mjs'

// La musica può cambiare a metà stagione. Escludere il confronto già
// usato dall'indice e preferire gli episodi adiacenti dello stesso gruppo.
export function vicini(gruppo, i) {
  const usato = i+1 < gruppo.length ? i+1 : i-1
  return gruppo.map((file,j)=>({file,j}))
    .filter(({j})=>j!==i && j!==usato)
    .sort((a,b)=>Math.abs(a.j-i)-Math.abs(b.j-i)).map(r=>r.file)
}

export function intervallo({durata,capitoli}, fine) {
  if (durata<600) return null
  const candidati=[]
  for (let i=0;i<capitoli.length-1;i++) {
    const {nome,inizio:da}=capitoli[i], a=capitoli[i+1].inizio
    if (!/^(?:chapter|capitolo)?\s*\d+$/i.test(nome.trim())) continue
    if (!(da>=0 && a<=durata && a-da>=84 && a-da<=96)) continue
    if (fine ? durata-a<=45 : da<=300 && a<durata/2) candidati.push({da,a})
  }
  return candidati.length===1 ? candidati[0] : null
}

// Un confronto continuo può spezzarsi nelle parti meno dinamiche.
// Richiedere correlazione in tutti e sei i blocchi allo stesso scarto.
export function stessaMusica(x,y) {
  if (Math.min(x.length,y.length)<83*5120) return false
  const a=impronta(x)
  for (const fase of [0,256,128,384]) {
    const b=impronta(y.subarray(fase))
    for (let d=-10;d<=10;d++) {
      let ok=true
      for (let k=0;k<6 && ok;k++) {
        let xy=0,xx=0,yy=0
        const da=Math.floor(k*a.length/6), fine=Math.floor((k+1)*a.length/6)
        for (let i=da;i<fine;i++) {
          if (!b[i+d]) continue
          for (let j=0;j<8;j++) {
            const u=a[i][j],v=b[i+d][j]
            xy+=u*v
            xx+=u*u
            yy+=v*v
          }
        }
        ok=xx>20 && yy>20 && xy>0.22*Math.sqrt(xx*yy)
      }
      if (ok) return true
    }
  }
  return false
}

export function ricorrente(file, meta, altri, fine, audio=leggiAudio, info=metadati, confronto=stessaMusica) {
  const segmento=intervallo(meta,fine)
  if (!segmento || altri.length<2) return null
  const n=segmento.a-segmento.da
  let base, conferme=0
  for (const altro of [...new Set(altri)].filter(f=>f!==file).slice(0,4)) {
    const s=intervallo(info(altro),fine)
    if (!s || Math.abs(s.a-s.da-n)>1) continue
    base ??= audio(file,segmento.da,n)
    const riscontro=audio(altro,s.da,s.a-s.da)
    if (Math.abs(base.length/5120-n)>0.6 || Math.abs(riscontro.length/5120-(s.a-s.da))>0.6) continue
    if (confronto(base,riscontro) && ++conferme===2)
      return fine ? {da:segmento.da} : segmento
  }
  return null
}
