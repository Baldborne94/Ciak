import { Link } from 'react-router-dom'
import VistaVideoteca from './VistaVideoteca'
import ScegliCartella from './ScegliCartella'
import ApriFilmLocale from './ApriFilmLocale'
import MenuAltro from './MenuAltro'

// La testata della videoteca: le due viste, «Aggiorna», la «Salute» col
// numero di ciò che c'è da sistemare (subito visibile, invece di un nome che
// non dice niente), e un menu per ciò che serve di rado. «Riapri la cartella»
// resta fuori: senza, la videoteca è vuota.
export default function AzioniVideoteca({
  conVista,
  collegato,
  cartella,
  cartellaDaRiaprire,
  onCartellaPronta,
  onErrore,
  onAggiorna,
  aggiornando,
  onScollegaCartella,
  casaCollegata,
  urlCasa,
  onScollegaCasa,
  onServerCasa,
  problemi,
}: {
  conVista: boolean
  collegato: boolean
  cartella: string | null
  cartellaDaRiaprire: boolean
  onCartellaPronta: () => void
  onErrore: (e: string) => void
  onAggiorna: () => void
  aggiornando: boolean
  onScollegaCartella: () => void
  casaCollegata: boolean
  urlCasa: string | undefined
  onScollegaCasa: (ovunque?: boolean) => void
  // Mostra il modulo per collegare il server di casa; null se è già aperto.
  onServerCasa: (() => void) | null
  // Quante cose da sistemare si sanno senza leggere i file (vedi saluteVideoteca).
  problemi: number
}) {
  return (
    // Un blocco solo, che non si stringe: separati, la riga del titolo li
    // schiacciava e andavano a capo uno per uno.
    <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
      {conVista && <VistaVideoteca attuale="elenco" />}
      <Link to="/streaming/corsia" className="btn-ghost">📼 Corsia 1997 · Demo</Link>
      {collegato && (
        <>
          {cartellaDaRiaprire && <ScegliCartella riapri etichetta={`📂 Riapri la cartella «${cartella}»`} className="btn-primary" onFatto={onCartellaPronta} onErrore={onErrore} />}
          <Link to="/streaming/ideale" className="btn-ghost">Videoteca ideale</Link>
          <button onClick={onAggiorna} disabled={aggiornando} className="btn-ghost">
            🔄 Aggiorna
          </button>
          <Link
            to="/streaming/salute"
            className="btn-ghost"
            aria-label={problemi > 0 ? `Salute della videoteca: ${problemi === 1 ? '1 cosa' : `${problemi} cose`} da sistemare` : 'Salute della videoteca'}
            title="File rotti, doppioni, sottotitoli, episodi mancanti, spazio da liberare"
          >
            🩺 Salute
            {problemi > 0 && <span className="rounded-full bg-amber-500/20 px-1.5 text-xs text-amber-300">{problemi}</span>}
          </Link>
          <MenuAltro>
            <Link to="/streaming/dialoghi" className="btn-ghost">
              🔎 Cerca nei dialoghi
            </Link>
            <Link to="/streaming/anno" className="btn-ghost">
              📅 Il tuo anno in videoteca
            </Link>
            <Link to="/streaming/valigia" className="btn-ghost">
              🧳 Prepara la valigia
            </Link>
            <ApriFilmLocale />
            {cartella ? (
              <button onClick={onScollegaCartella} className="btn-ghost">
                Scollega la cartella
              </button>
            ) : (
              <ScegliCartella etichetta="📂 Collega una cartella" onFatto={onCartellaPronta} onErrore={onErrore} />
            )}
            {!casaCollegata && onServerCasa && (
              <button onClick={onServerCasa} className="btn-ghost">
                🏠 Server di casa
              </button>
            )}
            {casaCollegata && (
              <>
                <button onClick={() => onScollegaCasa(false)} className="btn-ghost" title={`${urlCasa ?? ''}: gli altri dispositivi restano collegati`}>
                  Scollega il server da questo dispositivo
                </button>
                <button
                  onClick={() => {
                    if (window.confirm('Scollegare il server di casa da tutti i dispositivi? Per ricollegarlo serviranno di nuovo utente e password di Jellyfin.')) onScollegaCasa(true)
                  }}
                  className="btn-ghost"
                >
                  Scollega il server ovunque
                </button>
              </>
            )}
          </MenuAltro>
        </>
      )}
    </div>
  )
}
