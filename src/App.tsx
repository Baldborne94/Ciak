import { lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import RequireAuth from './components/RequireAuth'

// Pages are code-split: each is fetched only when its route is visited,
// keeping the initial bundle small. The shell (Layout/RequireAuth) stays eager.
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Search = lazy(() => import('./pages/Search'))
const TitleDetail = lazy(() => import('./pages/TitleDetail'))
const ListPage = lazy(() => import('./pages/ListPage'))
const Favorites = lazy(() => import('./pages/Favorites'))
const TasteProfile = lazy(() => import('./pages/TasteProfile'))
const ListsPage = lazy(() => import('./pages/ListsPage'))
const CustomListPage = lazy(() => import('./pages/CustomListPage'))
const PublicListPage = lazy(() => import('./pages/PublicListPage'))
const ListaTmdbPage = lazy(() => import('./pages/ListaTmdbPage'))
const PublicWatchlistPage = lazy(() => import('./pages/PublicWatchlistPage'))
const DiaryPage = lazy(() => import('./pages/DiaryPage'))
const StreamingPage = lazy(() => import('./pages/StreamingPage'))
const StreamingPlayerPage = lazy(() => import('./pages/StreamingPlayerPage'))
const NegozioPage = lazy(() => import('./pages/NegozioPage'))
const CorsiaPage = lazy(() => import('./pages/CorsiaNasPage'))
const IdealePage = lazy(() => import('./pages/IdealePage'))
const SalutePage = lazy(() => import('./pages/SalutePage'))
const DialoghiPage = lazy(() => import('./pages/DialoghiPage'))
const AnnoVideotecaPage = lazy(() => import('./pages/AnnoVideotecaPage'))
const AnnoPage = lazy(() => import('./pages/AnnoPage'))
const ValigiaPage = lazy(() => import('./pages/ValigiaPage'))
const StatsPage = lazy(() => import('./pages/StatsPage'))
const UpcomingPage = lazy(() => import('./pages/UpcomingPage'))
const DaRecuperare = lazy(() => import('./pages/DaRecuperare'))
const PremiPage = lazy(() => import('./pages/PremiPage'))
const SaghePage = lazy(() => import('./pages/SaghePage'))
const GenrePage = lazy(() => import('./pages/GenrePage'))
const PersonPage = lazy(() => import('./pages/PersonPage'))
const StudioPage = lazy(() => import('./pages/StudioPage'))
const CollectionPage = lazy(() => import('./pages/CollectionPage'))
const Settings = lazy(() => import('./pages/Settings'))
const Login = lazy(() => import('./pages/Login'))
const GuidePage = lazy(() => import('./pages/GuidePage'))
const SharedTitlePage = lazy(() => import('./pages/SharedTitlePage'))
const NotFound = lazy(() => import('./pages/NotFound'))

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="search" element={<Search />} />
        <Route path="explore" element={<Search />} />
        <Route path="genre/:type/:genreId" element={<GenrePage />} />
        <Route path="person/:id" element={<PersonPage />} />
        <Route path="studio/:id" element={<StudioPage />} />
        <Route path="collection/:id" element={<CollectionPage />} />
        <Route path="title/:mediaType/:id" element={<TitleDetail />} />
        <Route path="login" element={<Login />} />
        {/* Guida / tutorial: accessibile a tutti, anche da ospite. */}
        <Route path="guida" element={<GuidePage />} />
        {/* Viste pubbliche condivise: niente login richiesto. */}
        <Route path="lista/:id" element={<PublicListPage />} />
        <Route path="lista-tmdb/:id" element={<ListaTmdbPage />} />
        <Route path="premi" element={<PremiPage />} />
        <Route path="watchlist/:userId" element={<PublicWatchlistPage />} />
        {/* Consiglio ricevuto da un altro utente: il link gira fuori dall'app. */}
        <Route path="consiglia/:mediaType/:id" element={<SharedTitlePage />} />
        <Route
          path="lists/watchlist"
          element={
            <RequireAuth>
              <ListPage status="to_watch" />
            </RequireAuth>
          }
        />
        <Route
          path="lists/in-progress"
          element={
            <RequireAuth>
              <ListPage status="in_progress" />
            </RequireAuth>
          }
        />
        <Route
          path="lists/abandoned"
          element={
            <RequireAuth>
              <ListPage status="abandoned" />
            </RequireAuth>
          }
        />
        <Route
          path="favorites"
          element={
            <RequireAuth>
              <Favorites />
            </RequireAuth>
          }
        />
        <Route
          path="profilo"
          element={
            <RequireAuth>
              <TasteProfile />
            </RequireAuth>
          }
        />
        <Route
          path="liste"
          element={
            <RequireAuth>
              <ListsPage />
            </RequireAuth>
          }
        />
        <Route
          path="liste/:id"
          element={
            <RequireAuth>
              <CustomListPage />
            </RequireAuth>
          }
        />
        <Route
          path="diario"
          element={
            <RequireAuth>
              <DiaryPage />
            </RequireAuth>
          }
        />
        <Route
          path="streaming"
          element={
            <RequireAuth>
              <StreamingPage />
            </RequireAuth>
          }
        />
        {/* La cineteca: la videoteca in 3D, con la sala cinema. Prima di
            `:fileId`, e comunque un indirizzo fisso vince su uno con un
            parametro. Il vecchio indirizzo del negozio porta qui. */}
        <Route
          path="streaming/cineteca"
          element={
            <RequireAuth>
              <NegozioPage />
            </RequireAuth>
          }
        />
        <Route path="streaming/corsia" element={<RequireAuth><CorsiaPage /></RequireAuth>} />
        <Route path="streaming/ideale" element={<RequireAuth><IdealePage /></RequireAuth>} />
        {/* La salute della videoteca: cosa non va nei file (vedi SalutePage). */}
        <Route
          path="streaming/salute"
          element={
            <RequireAuth>
              <SalutePage />
            </RequireAuth>
          }
        />
        {/* La valigia per i viaggi: cosa salvare per guardarlo senza rete. */}
        <Route
          path="streaming/valigia"
          element={
            <RequireAuth>
              <ValigiaPage />
            </RequireAuth>
          }
        />
        {/* Il tuo anno in videoteca: il riepilogo di ciò che si è guardato. */}
        <Route
          path="streaming/anno"
          element={
            <RequireAuth>
              <AnnoVideotecaPage />
            </RequireAuth>
          }
        />
        {/* Cerca nei dialoghi: una battuta, e il film parte da lì (vedi DialoghiPage). */}
        <Route
          path="streaming/dialoghi"
          element={
            <RequireAuth>
              <DialoghiPage />
            </RequireAuth>
          }
        />
        <Route
          path="streaming/:fileId"
          element={
            <RequireAuth>
              <StreamingPlayerPage />
            </RequireAuth>
          }
        />
        {/* Il tuo anno: il riepilogo di tutto l'archivio (vedi AnnoPage). */}
        <Route
          path="anno"
          element={
            <RequireAuth>
              <AnnoPage />
            </RequireAuth>
          }
        />
        <Route
          path="statistiche"
          element={
            <RequireAuth>
              <StatsPage />
            </RequireAuth>
          }
        />
        <Route
          path="in-arrivo"
          element={
            <RequireAuth>
              <UpcomingPage />
            </RequireAuth>
          }
        />
        {/* «Da recuperare»: i più votati che non hai ancora in archivio.
            Richiede il login perché la sottrazione è la funzione: senza la tua
            collezione sarebbe solo la classifica di TMDB. */}
        <Route
          path="saghe"
          element={
            <RequireAuth>
              <SaghePage />
            </RequireAuth>
          }
        />
        <Route
          path="da-recuperare"
          element={
            <RequireAuth>
              <DaRecuperare />
            </RequireAuth>
          }
        />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
