import { useEffect, useState, type ReactNode } from 'react'
import { logoTitoloUrl } from '../lib/tmdb'

// Il titolo disegnato (il logo di TMDB) al posto del titolo scritto, come
// sulle piattaforme. È un'immagine col titolo per testo alternativo: per un
// lettore di schermo, e per i test, resta il titolo. Se il logo non c'è o non
// arriva si vede ciò che sta dentro (il titolo scritto): mai un buco.
export default function LogoTitolo({
  titolo,
  logo,
  misura = 'w500',
  className = '',
  children,
}: {
  titolo: string
  logo: string | null | undefined
  misura?: 'w300' | 'w500'
  className?: string
  children: ReactNode
}) {
  const [rotto, setRotto] = useState(false)
  useEffect(() => setRotto(false), [logo])
  const src = rotto ? null : logoTitoloUrl(logo ?? null, misura)
  if (!src) return <>{children}</>
  return <img src={src} alt={titolo} draggable={false} onError={() => setRotto(true)} className={`object-contain object-left-bottom drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] ${className}`} />
}
