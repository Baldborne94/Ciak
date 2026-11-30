// Il «← Indietro» del telefono e del tablet (TornaIndietro): nell'app
// installata non c'è il tasto indietro del browser, e da una scheda o da una
// persona si tornava solo dal menu, ricominciando da capo.
//
// Non serve nelle pagine della barra in basso (ci si arriva da lì, e da lì si
// riparte) né nella videoteca, le cui pagine hanno già il loro ritorno
// («← Videoteca», «← Torna alla cineteca»).

const PRINCIPALI = ['/', '/search', '/explore', '/diario', '/favorites', '/liste', '/login']

export function paginaInterna(percorso: string): boolean {
  if (PRINCIPALI.includes(percorso)) return false
  if (percorso === '/streaming' || percorso.startsWith('/streaming/')) return false
  if (percorso.startsWith('/lists/')) return false
  return true
}

// Si può tornare alla pagina di prima dentro Ciak? React Router tiene in
// `history.state.idx` quante pagine si sono aperte in questa scheda: a 0 si è
// arrivati da fuori (un link condiviso, l'app appena aperta), e «indietro»
// uscirebbe da Ciak. Allora si va alla Sala.
export function puoTornare(stato: unknown): boolean {
  const idx = (stato as { idx?: unknown } | null)?.idx
  return typeof idx === 'number' && idx > 0
}
