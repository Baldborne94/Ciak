import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import Modal from './Modal'
import { useAuth } from '../lib/auth'
import { useProfiloBambini } from '../lib/useProfiloBambini'
import { adatto, esciDalProfilo, paginaPermessa } from '../lib/profiloBambini'
import { copiaArchivio, useCopieVideoteca } from '../lib/copieVideoteca'
import { getCachedFacts } from '../lib/titleFactsCache'

// Col profilo bambini attivo (vedi profiloBambini.ts): una fascia in cima che
// lo dice, con l'uscita col PIN, e la guardia delle pagine. Fuori dalla
// videoteca si torna alla videoteca; un film non adatto, aperto da un vecchio
// link o dalla cronologia, non parte.
export default function GuardiaBambini() {
  const profilo = useProfiloBambini()
  const { pathname } = useLocation()
  const { user } = useAuth()
  const [esco, setEsco] = useState(false)
  // Il titolo di un film si sa dalla copia della videoteca, in IndexedDB.
  const copie = useCopieVideoteca(user?.id)
  if (!profilo) return null

  const film = /^\/streaming\/((?:loc|jf)-[^/]+)$/.exec(pathname)?.[1]
  let permesso = paginaPermessa(pathname)
  // Finché la copia non è in memoria (pochi millisecondi) non si decide: si
  // riporterebbe alla videoteca un film permesso.
  let inAttesa = false
  if (permesso && film && user && !copie.pronte) inAttesa = true
  else if (permesso && film && user) {
    const voce = copiaArchivio(user.id)?.dati.find((v) => v.drive_file_id === film)
    const chiave = voce?.tmdb_id && voce.media_type ? `${voce.media_type}-${voce.tmdb_id}` : null
    permesso = !!chiave && adatto(getCachedFacts([chiave]).get(chiave), profilo.eta)
  }

  return (
    <>
      {!permesso && !inAttesa && <Navigate to="/streaming" replace />}
      <div role="status" className="border-b border-sky-500/40 bg-sky-500/10">
        <div className="container-cine flex flex-wrap items-center justify-between gap-2 py-2 text-sm text-sky-100">
          <p>👧 Profilo bambini: solo la videoteca, coi titoli fino a {profilo.eta} anni.</p>
          <button type="button" onClick={() => setEsco(true)} className="btn-ghost px-3 py-1 tocco:py-2.5">
            Esci dal profilo bambini
          </button>
        </div>
      </div>
      {esco && <UscitaColPin onChiudi={() => setEsco(false)} />}
    </>
  )
}

function UscitaColPin({ onChiudi }: { onChiudi: () => void }) {
  const [pin, setPin] = useState('')
  const [sbagliato, setSbagliato] = useState(false)
  async function esci(e: FormEvent) {
    e.preventDefault()
    if (await esciDalProfilo(pin)) onChiudi()
    else {
      setSbagliato(true)
      setPin('')
    }
  }
  return (
    <Modal title="Esci dal profilo bambini" onClose={onChiudi}>
      <form onSubmit={(e) => void esci(e)} className="space-y-3">
        <label className="block text-sm text-zinc-300">
          PIN
          <input type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value)} className="input-cine mt-1 block w-32" autoFocus />
        </label>
        {sbagliato && (
          <p role="alert" className="text-sm text-amber-300">
            PIN sbagliato.
          </p>
        )}
        <button type="submit" className="btn-primary">
          Esci
        </button>
      </form>
    </Modal>
  )
}
