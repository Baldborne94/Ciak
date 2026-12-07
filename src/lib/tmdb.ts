// Facciata del catalogo TMDB.
//
// Il file era diventato il modulo-discarica del progetto: 1376 righe con
// dentro ricerca, dettagli, persone, saghe, studi, sottogeneri e la logica dei
// titoli leggibili. Ogni funzione nuova finiva lì perché era comodo, e per
// leggerne una bisognava scorrere tutte le altre.
//
// Ora ognuna di quelle parti sta in `src/lib/tmdb/`. Questo file resta come
// porta d'ingresso: le chiamate sparse nell'app continuano a importare da
// `../lib/tmdb` e non si sono accorte di niente. Chi aggiunge una funzione la
// mette nel modulo giusto e la ri-esporta da qui.
export { ErroreTmdb, tmdbConfigurato, titoloSparito } from './tmdb/client'
export { posterUrl, backdropUrl, profileUrl, logoUrl, logoTitoloUrl, scegliLogo, getImmaginiTitolo, type LogoTmdb } from './tmdb/images'
export { altriTitoli, isReadableTitle, fallbackReadableTitle, displayTitle, titoloOriginale } from './tmdb/titles'
export { type BrowseSort } from './tmdb/discover'
export {
  getTrending,
  cercaFilm,
  searchMulti,
  getGenres,
  getAnime,
  getPervertitoAnime,
  getCartoons,
  resolveSuggestions,
  getUpcoming,
  resolveKeywordIds,
  discoverByGenre,
  discoverByGenres,
  getRecentReleases,
  type DiscoverFilters,
} from './tmdb/browse'
export { discoverMigliori, getFilmPerId, parametriMigliori, type FiltriMigliori } from './tmdb/classifiche'
export {
  fetchTitleFacts,
  fetchGenreIds,
  fetchReadableTitle,
  fetchOriginalTitle,
  fetchTitoloEPoster,
  fetchAlternativeTitles,
  getDetail,
  getSeason,
  getSeasonEpisodeNames,
  getRecommendations,
} from './tmdb/detail'
export { getRecensioni, getListeConTitolo, getListaTmdb, type Recensione, type ListaUtente, type ListaTmdb } from './tmdb/community'
export { searchPerson, getPersonDetail, resolvePeople } from './tmdb/people'
export { getRetroCustodia, type RetroCustodia } from './tmdb/retro'
export { getStagioniUscite, type StagioneUscita } from './tmdb/stagioni'
export {
  searchCollection,
  getCollection,
  resolveSagas,
  resolveSagaIds,
  getReleaseYears,
  getSearchTitles,
  getTitleGenres,
  getTitleDetails,
  getTitleSagas,
  getSagaContinuations,
  sagaDelFilm,
  getRelatedCollections,
  type SagaContinuation,
} from './tmdb/collections'
export { searchCompany, getCompany, discoverByCompany, resolveStudios, studioOmonimoPiuGrande } from './tmdb/companies'
