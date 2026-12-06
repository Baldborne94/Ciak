// Il promemoria per aprire Ciak da fuori casa (Impostazioni → «Da fuori
// casa»): l'indirizzo giusto e se il server di casa si raggiunge anche da lì.
// Fuori casa si arriva al NAS solo con Tailscale, dagli indirizzi «…ts.net»;
// quelli della rete di casa (192.168.…, il nome del NAS) da fuori non
// rispondono, e un Jellyfin collegato così mostra la videoteca ma non i video.
//
// L'indirizzo non sta nel codice (ogni NAS ha il suo): Ciak se lo ricorda la
// prima volta che lo si apre da Tailscale, così lo sa dire anche aperto da casa.

import { logFailure } from './logFailure'

export const CHIAVE_INDIRIZZO = 'ciak:indirizzo-fuori-casa'

function nomeHost(indirizzo: string): string | null {
  try {
    return new URL(indirizzo).hostname.toLowerCase()
  } catch {
    // Un indirizzo che non si legge non è di nessuna rete.
    return null
  }
}

// Un indirizzo di Tailscale: il nome «…ts.net» o un 100.64–127.x.x.
export function diTailscale(indirizzo: string): boolean {
  const host = nomeHost(indirizzo)
  if (!host) return false
  if (host.endsWith('.ts.net')) return true
  const m = /^100\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host)
  return !!m && Number(m[1]) >= 64 && Number(m[1]) <= 127
}

// Un indirizzo che risponde solo dentro casa: le reti private, il computer
// stesso, i nomi senza dominio («bloodnas») e quelli «.local».
export function soloDiCasa(indirizzo: string): boolean {
  const host = nomeHost(indirizzo)
  if (!host || diTailscale(indirizzo)) return false
  if (host === 'localhost' || host.endsWith('.local') || !host.includes('.')) return true
  const ip = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host)
  if (!ip) return false
  const [a, b] = [Number(ip[1]), Number(ip[2])]
  return a === 10 || a === 127 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31)
}

// L'indirizzo da aprire fuori casa: quello di adesso se è di Tailscale (e lo
// si ricorda), se no quello ricordato da una volta precedente.
export function indirizzoFuoriCasa(origine: string, archivio: Pick<Storage, 'getItem' | 'setItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): string | null {
  if (diTailscale(origine)) {
    try {
      archivio?.setItem(CHIAVE_INDIRIZZO, origine)
    } catch (e) {
      // Spazio finito: l'indirizzo lo si sa lo stesso, adesso, da dove si è.
      logFailure('Indirizzo per fuori casa')(e)
    }
    return origine
  }
  try {
    const ricordato = archivio?.getItem(CHIAVE_INDIRIZZO) ?? null
    return ricordato && diTailscale(ricordato) ? ricordato : null
  } catch {
    return null
  }
}
