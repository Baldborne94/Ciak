import { useEffect, useState } from 'react'
import { indirizzoFuoriCasa, soloDiCasa } from '../lib/fuoriCasa'
import { EVENTO_JELLYFIN, leggiJellyfin } from '../lib/jellyfin'
import { logFailure } from '../lib/logFailure'

// Nelle Impostazioni: il promemoria per aprire Ciak da un altro dispositivo o
// da un'altra rete. L'indirizzo, i passi con Tailscale, e se il server di
// casa risponde anche da fuori: collegato con un indirizzo di casa la
// videoteca si vede ma i video non partono, e da fuori non si capisce perché.
export default function FuoriCasaImpostazioni({ origine = typeof window !== 'undefined' ? window.location.origin : '' }: { origine?: string }) {
  const indirizzo = indirizzoFuoriCasa(origine)
  const [casa, setCasa] = useState(() => leggiJellyfin()?.url ?? null)
  const [copiato, setCopiato] = useState(false)
  useEffect(() => {
    const aggiorna = () => setCasa(leggiJellyfin()?.url ?? null)
    window.addEventListener(EVENTO_JELLYFIN, aggiorna)
    return () => window.removeEventListener(EVENTO_JELLYFIN, aggiorna)
  }, [])

  function copia() {
    if (!indirizzo) return
    navigator.clipboard
      ?.writeText(indirizzo)
      .then(() => setCopiato(true))
      .catch(logFailure('Copia dell’indirizzo per fuori casa'))
  }

  return (
    <section aria-label="Da fuori casa" className="rounded-xl border border-theatre-800 bg-theatre-900/60 p-5 md:col-span-2">
      <h2 className="mb-3 font-display text-xl tracking-wide text-zinc-100">🌍 Da fuori casa</h2>
      <p className="text-sm text-zinc-400">Per aprire Ciak da un altro PC, dal telefono o da un’altra rete (ufficio, casa di amici, hotspot).</p>

      <div className="mt-4 rounded-lg border border-theatre-800 bg-theatre-950/60 p-3">
        <p className="text-xs uppercase tracking-wide text-zinc-500">Indirizzo da aprire</p>
        {indirizzo ? (
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <code className="break-all text-base text-projector">{indirizzo}</code>
            <button type="button" onClick={copia} className="rounded-lg border border-theatre-700 px-2 py-1 text-xs text-zinc-300 hover:bg-theatre-800">
              {copiato ? '✓ Copiato' : '📋 Copia'}
            </button>
          </div>
        ) : (
          <p className="mt-1 text-sm text-zinc-300">
            Ancora non lo so: apri Ciak una volta dall’indirizzo di Tailscale (quello che finisce in <code>.ts.net</code>) e comparirà qui.
          </p>
        )}
      </div>

      <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm text-zinc-300">
        <li>
          Sul dispositivo installa <strong>Tailscale</strong> (tailscale.com/download, o l’app sul telefono) ed entra con lo <strong>stesso account</strong> del NAS.
          Quando dice «Connected», il NAS è raggiungibile da qualunque rete.
        </li>
        <li>Apri l’indirizzo qui sopra in Chrome o Edge.</li>
        <li>Entra con la tua email e password di Ciak: la videoteca e il server di casa arrivano da soli.</li>
      </ol>
      <p className="mt-3 text-sm text-zinc-400">
        Gli indirizzi <code>192.168…</code> funzionano solo dentro casa. Per un PC non tuo, dall’app di Tailscale puoi condividere solo il NAS con l’account di chi lo usa.
      </p>

      {casa && (
        <p className={`mt-4 rounded-lg p-3 text-sm ${soloDiCasa(casa) ? 'border border-amber-500/40 bg-amber-500/10 text-amber-200' : 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-200'}`}>
          {soloDiCasa(casa) ? (
            <>
              ⚠️ Il server di casa è collegato con <code className="break-all">{casa}</code>, che risponde solo dentro casa: fuori la videoteca si vede ma i video non
              partono. Ricollegalo (Videoteca → «⋯ Altro») con l’indirizzo di Tailscale di Jellyfin.
            </>
          ) : (
            <>
              ✓ Il server di casa (<code className="break-all">{casa}</code>) si raggiunge anche da fuori, con Tailscale acceso.
            </>
          )}
        </p>
      )}

      <p className="mt-3 text-sm text-zinc-400">
        Fuori casa i video passano dalla connessione di casa in uscita, spesso lenta: se un film si ferma troppe volte a caricare, Ciak passa da solo alla qualità ridotta e lo
        dice.
      </p>
    </section>
  )
}
