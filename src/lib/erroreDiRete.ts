// «Failed to fetch» non dice niente a chi guarda: vuol dire solo che la
// richiesta non è arrivata al server. Al login succede quasi sempre per un
// motivo preciso: sul NAS, fuori casa, Tailscale spento sul dispositivo (il
// NAS si raggiunge solo da lì); altrove, la connessione che manca. Lo si dice
// con parole sue, e cosa fare.

// I modi in cui i browser dicono «la rete non ha risposto».
const DI_RETE = /failed to fetch|networkerror|load failed|network request failed|fetch failed|err_internet_disconnected/i

export function eErroreDiRete(messaggio: string): boolean {
  return DI_RETE.test(messaggio)
}

export function spiegaErroreDiRete(messaggio: string, dove: { suNas: boolean; inLinea: boolean }): string {
  if (!eErroreDiRete(messaggio)) return messaggio
  if (!dove.inLinea) return 'Questo dispositivo non è collegato a internet: collegalo e riprova.'
  if (dove.suNas) return 'Il server di casa non risponde. Fuori casa serve Tailscale acceso su questo dispositivo; in casa, controlla che il NAS sia acceso.'
  return 'Ciak non riesce a raggiungere il server: controlla la connessione e riprova.'
}

// Dove si è ora: sul NAS la configurazione la scrive il suo server nella
// pagina (vedi configurazione.ts); in sviluppo no.
export function spiegaQui(messaggio: string): string {
  return spiegaErroreDiRete(messaggio, {
    suNas: typeof window !== 'undefined' && !!window.__CIAK__,
    inLinea: typeof navigator === 'undefined' || navigator.onLine !== false,
  })
}
