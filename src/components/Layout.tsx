import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar'
import ScrollManager from './ScrollManager'
import ToastHost from './ToastHost'
import InstallPrompt from './InstallPrompt'
import ReleaseAlerts from './ReleaseAlerts'
import ErrorBoundary from './ErrorBoundary'
import SchemaBanner from './SchemaBanner'
import BackupBanner from './BackupBanner'
import AccessoBanner from './AccessoBanner'
import RecuperoPassword from './RecuperoPassword'
import GuardiaBambini from './GuardiaBambini'
import OfflineBanner from './OfflineBanner'
import NuovaVersioneBanner from './NuovaVersioneBanner'
import TitoliItaliani from './TitoliItaliani'
import RicercaUnica from './RicercaUnica'
import RicordaServerCasa from './RicordaServerCasa'
import BarraInBasso from './BarraInBasso'
import TornaIndietro from './TornaIndietro'
import { Loader } from './States'
import { classePassaggio } from '../lib/passaggioPagina'

export default function Layout() {
  // La key sul path fa rimontare il boundary cambiando pagina: così un errore
  // su una rotta non "blocca" anche quelle a cui navighi dopo.
  const { pathname } = useLocation()
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollManager />
      <TitoliItaliani />
      <RicordaServerCasa />
      <Navbar />
      <NuovaVersioneBanner />
      <AccessoBanner />
      <RecuperoPassword />
      <GuardiaBambini />
      <OfflineBanner />
      <SchemaBanner />
      <BackupBanner />
      <main className="container-cine flex-1 py-8">
        <TornaIndietro />
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<Loader label="Carico…" />}>
            {/* L'involucro del passaggio sta DENTRO Suspense: si monta quando la
                pagina è pronta, così affiora la pagina e non il «Carico…». La
                key lo rimonta cambiando indirizzo (non cambiando solo i
                parametri: filtrare non è arrivare altrove). */}
            <div key={pathname} className={classePassaggio(pathname)}>
              <Outlet />
            </div>
          </Suspense>
        </ErrorBoundary>
      </main>
      <ToastHost />
      <RicercaUnica />
      <InstallPrompt />
      <ReleaseAlerts />
      <BarraInBasso />
      {/* In fondo, sotto i 1280 pixel, lo spazio della barra in basso (BarraInBasso). */}
      <footer className="border-t border-theatre-800/80 pb-28 pt-6 xl:pb-6">
        <div className="container-cine flex flex-col items-center justify-between gap-2 text-sm text-zinc-500 sm:flex-row">
          <p>
            <img src="/ciak.svg" alt="" width={20} height={20} className="mr-1 inline-block h-5 w-5 align-text-bottom" />
            <span className="font-display tracking-wide">Ciak</span> — il
            tuo archivio personale di cinema.
          </p>
          <p>
            Dati forniti da{' '}
            <a
              href="https://www.themoviedb.org"
              target="_blank"
              rel="noreferrer"
              className="text-projector/80 hover:text-projector"
            >
              TMDB
            </a>
          </p>
        </div>
      </footer>
    </div>
  )
}
