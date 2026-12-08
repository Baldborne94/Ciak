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

// supabase-js, quando il login risponde 502, 503 o 504, non legge il corpo (il
// server del NAS ci scrive perché) e come messaggio mette la risposta passata a
// JSON.stringify: «{}». Vuol dire che il login non risponde: sul NAS, quasi
// sempre, che Ciak o il suo login si stanno riavviando dopo un aggiornamento.
function loginMuto(messaggio: string): boolean {
  const m = messaggio.trim()
  return m === '' || m === '{}'
}

export function spiegaErroreDiRete(messaggio: string, dove: { suNas: boolean; inLinea: boolean }): string {
  const muto = loginMuto(messaggio)
  if (!muto && !eErroreDiRete(messaggio)) return messaggio
  if (!dove.inLinea) return 'Questo dispositivo non è collegato a internet: collegalo e riprova.'
  if (muto) {
    return dove.suNas
      ? 'Il login di Ciak non risponde: se il NAS sta aggiornando Ciak, riprova fra un minuto; se dura, controlla sul NAS che i container «ciak» e «ciak-auth» siano accesi.'
      : 'Il server del login non risponde: riprova fra un minuto.'
  }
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
