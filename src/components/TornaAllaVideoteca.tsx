import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { haRitorno } from '../lib/viaggioCineteca'

// Il «torna indietro» del lettore: alla cineteca, davanti allo scaffale, se il
// disco veniva da lì (vedi viaggioCineteca.ts); se no all'elenco dei film.
export default function TornaAllaVideoteca() {
  const [dallaCineteca] = useState(haRitorno)
  const corsia = useLocation().state?.corsia
  if (corsia)
    return (
      <Link to="/streaming/corsia" state={{ corsia }} className="text-sm text-zinc-400 hover:text-projector">
        ← Torna alla corsia
      </Link>
    )
  return (
    <Link
      to={dallaCineteca ? '/streaming/cineteca' : '/streaming'}
      className="text-sm text-zinc-400 transition hover:text-projector"
    >
      {dallaCineteca ? '← Torna alla cineteca' : '← Torna ai film'}
    </Link>
  )
}
