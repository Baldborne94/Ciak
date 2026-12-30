import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useIdentityCtx } from '../lib/identityCtx'
import { EVENTO_CERCA_OVUNQUE } from '../lib/ricercaUnica'
import { EVENTO_APRI_MENU } from '../lib/barraInBasso'
import { useProfiloBambini } from '../lib/useProfiloBambini'
import MenuATendina, { type VoceMenu } from './MenuATendina'
import { CAPSULA_BARRA, classeIconaBarra, classeVoceBarra } from '../lib/voceBarra'

// La barra in alto ha poche voci, e le altre in tre tendine: con dieci voci
// in fila (Premi, Guida, In arrivo… accanto a Sala e Cerca) non si capiva
// cosa fosse importante, e le pagine della videoteca non c'erano affatto.
const primary = [
  { to: '/', label: 'Sala', end: true },
  { to: '/search', label: 'Cerca' },
]

// La videoteca è una voce sola: dentro si sceglie Elenco o Cineteca. Le sue
// pagine di servizio stanno a parte, in «🧰 Strumenti»: insieme in una
// tendina «Videoteca» confondevano la videoteca con i suoi attrezzi.
const videoteca = { to: '/streaming', label: '🎬 Videoteca' }
const strumenti: VoceMenu[] = [
  { to: '/streaming/corsia', label: '📼 Corsia 1997 · Demo' },
  { to: '/streaming/ideale', label: '⭐ Videoteca ideale' },
  { to: '/streaming/salute', label: '🩺 Salute' },
  { to: '/streaming/valigia', label: '🧳 Valigia' },
  { to: '/streaming/dialoghi', label: '💬 Cerca nei dialoghi' },
  { to: '/streaming/anno', label: '📅 Il tuo anno in videoteca' },
]

// Personal lists grouped under a dropdown. "Visti" e "Diario" ora sono una sola
// voce: il diario è il registro unico di tutto ciò che hai guardato.
const lists: VoceMenu[] = [
  { to: '/lists/watchlist', label: 'Da vedere' },
  { to: '/lists/in-progress', label: 'In corso' },
  { to: '/lists/abandoned', label: 'Abbandonati' },
  { to: '/diario', label: 'Visti & Diario' },
  { to: '/favorites', label: 'Preferiti' },
  { to: '/liste', label: 'Liste personali' },
]

// Quattro modi di trovare titoli nuovi, insieme.
const scopri: VoceMenu[] = [
  { to: '/in-arrivo', label: '🗓️ In arrivo' },
  { to: '/da-recuperare', label: '🏆 Da recuperare' },
  { to: '/saghe', label: '📚 Saghe' },
  { to: '/premi', label: '🏅 Premi' },
]

// "Profilo" non è qui: sul desktop si apre cliccando l'avatar/nome in alto a
// destra. Resta però nel menu compatto mobile (sotto), dove l'avatar è nascosto.
// La Guida è il ❓ accanto alle Impostazioni.
const trailing = [
  { to: '/statistiche', label: '📊 Statistiche' },
]

const dentro = (percorso: string, voci: VoceMenu[]) =>
  voci.some((v) => {
    const to = v.to.split('?')[0]
    return percorso === to || (!v.end && percorso.startsWith(`${to}/`))
  })

const linkClass = ({ isActive }: { isActive: boolean }) => classeVoceBarra(isActive)
const iconaClass = ({ isActive }: { isActive: boolean }) => classeIconaBarra(isActive)

// Sul computer la barra ha tre colonne: il marchio, la capsula con le voci al
// centro, le icone a destra. Le due ai lati sono larghe uguali (1fr), così la
// capsula sta al centro dello schermo e non «fra» due gruppi di larghezza
// diversa; se a 1280 pixel non ci stanno uguali, ognuna si allarga quanto le
// serve e la capsula si sposta di qualche pixel invece di andare a capo.
const TRE_COLONNE = 'xl:grid xl:grid-cols-[1fr_auto_1fr]'
// Sul computer la capsula è la barra: la riga sotto, a tutta larghezza, la
// tagliava in due.
const TESTATA = 'sticky top-0 z-30 border-b border-theatre-800/80 bg-theatre-950/80 backdrop-blur xl:border-transparent'

export default function Navbar() {
  const { user, signOut } = useAuth()
  const { nickname, avatarUrl } = useIdentityCtx()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const bambini = useProfiloBambini()
  const videotecaAttiva = pathname.startsWith('/streaming') && !dentro(pathname, strumenti)
  const [menuAperto, setMenuAperto] = useState(false)

  // Il menu si chiude da solo quando cambi pagina: lasciarlo aperto sopra la
  // schermata appena scelta è il modo più veloce per farlo sembrare rotto.
  useEffect(() => setMenuAperto(false), [pathname])

  // «☰ Altro» della barra in basso (BarraInBasso) apre questo stesso menu, e
  // toccato di nuovo lo richiude.
  useEffect(() => {
    const apri = () => setMenuAperto((a) => !a)
    window.addEventListener(EVENTO_APRI_MENU, apri)
    return () => window.removeEventListener(EVENTO_APRI_MENU, apri)
  }, [])
  useEffect(() => {
    if (!menuAperto) return
    const suTasto = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuAperto(false)
    }
    document.addEventListener('keydown', suTasto)
    return () => document.removeEventListener('keydown', suTasto)
  }, [menuAperto])

  async function onSignOut() {
    await signOut()
    navigate('/')
  }

  // Col profilo bambini (vedi profiloBambini.ts) la barra ha la sola videoteca:
  // le altre pagine riporterebbero comunque lì.
  if (bambini) {
    return (
      <header className={TESTATA}>
        <nav aria-label="Menu principale" className={`mx-auto flex h-16 w-full max-w-[120rem] items-center gap-4 px-4 sm:px-6 lg:px-10 ${TRE_COLONNE}`}>
          <span className="flex items-center gap-2 font-display text-2xl tracking-wide text-zinc-100">
            <img src="/ciak.svg" alt="" width={28} height={28} className="h-7 w-7" />
            Ciak
          </span>
          {/* Le due voci stanno nella stessa capsula della barra intera. Sul
              telefono restano in fila accanto al marchio: lì questa barra è
              l'unico menu (la barra in basso col profilo bambini non c'è). */}
          <div className={`flex items-center gap-4 xl:gap-1 ${CAPSULA_BARRA}`}>
            <NavLink to="/streaming" end className={linkClass}>
              🎬 Videoteca
            </NavLink>
            <NavLink to="/streaming/cineteca" className={linkClass}>
              🎞️ Cineteca
            </NavLink>
          </div>
        </nav>
      </header>
    )
  }

  return (
    <header className={TESTATA}>
      {/* La barra completa, con nove voci, vuole circa 1100px: nel contenitore
          delle pagine (1088px) non ci stava a nessuna larghezza, e sotto i
          1280px «Esci» finiva oltre il bordo. Compare solo da xl: un tablet
          girato in orizzontale (1024-1280px) ha il menu compatto, come in
          verticale. Larga quanto le pagine (container-cine), così il marchio
          e «Esci» stanno sopra i bordi del contenuto. */}
      <nav className={`mx-auto flex h-16 w-full max-w-[120rem] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10 ${TRE_COLONNE}`}>
        <NavLink to="/" className="group flex shrink-0 items-center gap-2 xl:justify-self-start">
          {/* L'icona dell'app (public/ciak.svg): la stessa della schermata Home. Decorativa,
              il nome del link resta «Ciak». */}
          <img src="/ciak.svg" alt="" width={36} height={36} className="h-9 w-9 transition-transform group-hover:rotate-12" />
          <span className="font-display text-2xl tracking-wide text-projector">
            Ciak
          </span>
        </NavLink>

        {/* La capsula: le voci in fila dentro un contorno solo, la pagina
            aperta come pillola piena (classeVoceBarra). */}
        <ul className={`hidden items-center gap-1 xl:flex ${CAPSULA_BARRA}`}>
          {primary.map((link) => (
            <li key={link.to}>
              <NavLink to={link.to} end={link.end} className={linkClass}>
                {link.label}
              </NavLink>
            </li>
          ))}

          <li>
            {/* Accesa nella videoteca e nella Cineteca, non negli strumenti, che hanno la loro tendina. */}
            {/* Un Link e non un NavLink: questo si dichiarerebbe attivo da sé in
                ogni /streaming/…, anche negli strumenti. */}
            <Link
              to={videoteca.to}
              aria-current={videotecaAttiva ? 'page' : undefined}
              className={linkClass({ isActive: videotecaAttiva })}
            >
              {videoteca.label}
            </Link>
          </li>
          <MenuATendina etichetta="Le mie liste" voci={lists} attivo={dentro(pathname, lists)} />
          <MenuATendina etichetta="Scopri" voci={scopri} attivo={dentro(pathname, scopri)} />
          <MenuATendina etichetta="🧰 Strumenti" voci={strumenti} attivo={dentro(pathname, strumenti)} />

          {trailing.map((link) => (
            <li key={link.to}>
              <NavLink to={link.to} className={linkClass}>
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>

        {/* A destra, sul computer, una capsula più piccola con le icone tonde:
            senza contorno, accanto a quella delle voci, sembravano avanzi. */}
        <div className={`flex shrink-0 items-center gap-2 xl:gap-1 xl:justify-self-end ${user ? CAPSULA_BARRA : ''}`}>
          {user ? (
            <>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event(EVENTO_CERCA_OVUNQUE))}
                title="Cerca ovunque (Ctrl+K)"
                aria-label="Cerca ovunque"
                className={`xl:flex ${classeIconaBarra(false)}`}
              >
                🔎
              </button>
              <NavLink
                to="/guida"
                title="Guida"
                aria-label="Guida"
                className={(stato) => `hidden xl:flex ${iconaClass(stato)}`}
              >
                ❓
              </NavLink>
              <NavLink
                to="/settings"
                title="Impostazioni"
                aria-label="Impostazioni"
                className={(stato) => `xl:flex ${iconaClass(stato)}`}
              >
                ⚙️
              </NavLink>
              {nickname && avatarUrl ? (
                <NavLink
                  to="/profilo"
                  title={user.email ?? undefined}
                  aria-label="Vai al profilo"
                  className="hidden items-center gap-2 rounded-lg px-1 transition hover:bg-theatre-800/60 sm:flex xl:h-9 xl:w-9 xl:justify-center xl:rounded-full xl:px-0 xl:hover:bg-white/10"
                >
                  <img
                    src={avatarUrl}
                    alt=""
                    className="h-7 w-7 rounded-full border border-projector/40 bg-theatre-800"
                  />
                  {/* Accanto alla barra completa non c'è posto per il nome: resta l'avatar. */}
                  <span className="max-w-[10rem] truncate text-sm text-zinc-300 xl:hidden">{nickname}</span>
                </NavLink>
              ) : (
                <span
                  className="hidden max-w-[12rem] truncate text-sm text-zinc-400 sm:inline xl:hidden"
                  title={user.email ?? undefined}
                >
                  {user.email}
                </span>
              )}
              {/* Sul telefono «Esci» sta nel menu: il posto in alto, che si usa
                  ogni giorno, non è per un pulsante che si usa quasi mai. */}
              <button onClick={onSignOut} className="btn-ghost hidden px-3 py-2 sm:inline-flex xl:rounded-full xl:bg-transparent xl:text-zinc-300 xl:hover:bg-white/10 xl:hover:text-zinc-100">
                Esci
              </button>
            </>
          ) : (
            <NavLink to="/login" className="btn-primary px-3 py-2">
              🎟️ Accedi
            </NavLink>
          )}

          {/* Il pulsante che apre il menu, solo sotto xl. */}
          <button
            type="button"
            onClick={() => setMenuAperto((a) => !a)}
            aria-expanded={menuAperto}
            aria-controls="menu-mobile"
            // Sul telefono col login il menu si apre da «☰ Altro», in basso.
            className={`btn-ghost px-3 py-2 xl:hidden ${user ? 'hidden sm:inline-flex' : ''}`}
          >
            <span aria-hidden="true">{menuAperto ? '✕' : '☰'}</span>{' '}
            <span className="text-sm">Menu</span>
          </button>
        </div>
      </nav>

      {/* Menu per telefono e tablet.
          Prima era una striscia che scorreva in orizzontale con dentro tredici
          voci: su uno schermo da 390px se ne vedevano quattro, l'ultima
          tagliata a metà, e Statistiche, Guida e AI restavano oltre il bordo
          senza alcun segnale che ci fosse altro. Un menu che si apre le mostra
          tutte, raggruppate, e non nasconde niente. */}
      {menuAperto && (
        <div id="menu-mobile" className="border-t border-theatre-800/80 xl:hidden">
          <nav aria-label="Menu principale" className="container-cine space-y-5 py-4">
            {[
              { titolo: 'Sfoglia', voci: [...primary, videoteca, ...trailing, { to: '/guida', label: '❓ Guida' }] },
              { titolo: 'Strumenti', voci: strumenti },
              { titolo: 'Scopri', voci: scopri },
              {
                titolo: 'Il tuo archivio',
                voci: [...lists, { to: '/profilo', label: 'Profilo' }],
              },
            ].map((gruppo) => (
              <div key={gruppo.titolo}>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {gruppo.titolo}
                </p>
                <ul className="grid grid-cols-2 gap-1">
                  {gruppo.voci.map((link) => (
                    <li key={link.to}>
                      <NavLink
                        to={link.to}
                        end={link.to === '/' || link.to === '/streaming'}
                        className={({ isActive }) =>
                          // py-3: un bersaglio che si prende col pollice senza
                          // mirare, non una riga di testo da centrare.
                          `block rounded-lg px-3 py-3 text-sm transition ${
                            isActive
                              ? 'bg-theatre-800 text-projector'
                              : 'text-zinc-300 hover:bg-theatre-800/60'
                          }`
                        }
                      >
                        {link.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {user && (
              <button type="button" onClick={onSignOut} className="btn-ghost w-full sm:hidden">
                Esci
              </button>
            )}
          </nav>
        </div>
      )}
    </header>
  )
}
