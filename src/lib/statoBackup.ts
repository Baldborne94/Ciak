export const avvisiBackup = {
  ok: '',
  assente: 'Nessuna copia del database trovata. Controlla ciak-backup sul NAS.',
  vecchio: 'L’ultimo backup risale a oltre 24 ore fa. Controlla ciak-backup sul NAS.',
  danneggiato: 'L’ultimo backup non ha superato la verifica. Conserva le copie precedenti e prova il ripristino isolato.',
  errore: 'Impossibile verificare i backup. Controlla ciak-monitor-backup sul NAS.',
}

export function statoBackup(valore: unknown): keyof typeof avvisiBackup {
  return typeof valore === 'string' && Object.prototype.hasOwnProperty.call(avvisiBackup, valore)
    ? valore as keyof typeof avvisiBackup : 'errore'
}
