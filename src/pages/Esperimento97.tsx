import { useEffect, useMemo, useState, type ComponentProps } from 'react'
import { Link } from 'react-router-dom'
import { useLibrary } from '../lib/libraryCtx'
import { pianta, profili, regolatore, cammino, centro, type Profilo } from '../lib/negozio97/pianta'
import { negozio } from '../lib/negozio97/negozio'
import type { VideoFile } from '../lib/fileVideo'
import CorsiaPage from './CorsiaPage'

export default function Esperimento97({
  video,
  aperta,
  extra,
  ...props
}: ComponentProps<typeof CorsiaPage> & { video: VideoFile[]; aperta: boolean }) {
  const [profilo, imposta] = useState<Profilo>('Bilanciato')
  const { lookup } = useLibrary()
  // L'arrivo delle date o dei preferiti non deve smontare una custodia già in mano.
  const [indice, aggiorna] = useState({ video, lookup })
  useEffect(() => {
    if (!aperta)
      aggiorna((prima) => (prima.video === video && prima.lookup === lookup ? prima : { video, lookup }))
  }, [aperta, video, lookup])
  const zone = useMemo(
    () =>
      pianta(
        props.film,
        (f) => {
          const [tipo, id] = f.chiave?.split('-') ?? []
          return !!tipo && !!indice.lookup(tipo, Number(id))?.isFavorite
        },
        new Map(indice.video.map((v) => [v.id, Date.parse(v.aggiunto ?? '')])),
      ),
    [props.film, indice],
  )
  const progetto = useMemo(
    () => ({
      zone,
      profilo,
      negozio,
      regolatore,
      cammino,
      centro,
      pixel: profili[profilo].pixel,
    }),
    [zone, profilo],
  )
  return (
    <CorsiaPage
      {...props}
      progetto={progetto}
      extra={
        <>
          {extra}
          <select
            aria-label="Qualità grafica"
            className="bg-black p-1"
            value={profilo}
            onChange={(e) => imposta(e.target.value as Profilo)}
          >
            {Object.keys(profili).map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <Link className="text-projector p-1" to="/streaming/corsia">
            Corsia originale
          </Link>
        </>
      }
    />
  )
}
