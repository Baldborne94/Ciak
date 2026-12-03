import type { MediaItem } from '../lib/types'
import MediaCard from './MediaCard'

// Tre colonne anche sul telefono, come nelle app di streaming: con due le
// locandine erano enormi e «Da recuperare» arrivava a quattro metri di pagina.
export default function MediaGrid({ items }: { items: MediaItem[] }) {
  return (
    <div className="grid grid-cols-3 gap-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
      {items.map((item, i) => (
        // La prima riga (fino a 5 colonne) è quella che vedi subito: caricala
        // ad alta priorità invece che pigra, così non fissi riquadri grigi.
        <MediaCard key={`${item.mediaType}-${item.id}`} item={item} priority={i < 5} />
      ))}
    </div>
  )
}
