import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import FuoriCasaImpostazioni from './FuoriCasaImpostazioni'
import { CHIAVE_INDIRIZZO } from '../lib/fuoriCasa'

const jellyfin = (url: string) => localStorage.setItem('ciak:jellyfin', JSON.stringify({ url, token: 't', userId: 'u', utente: 'ale' }))

beforeEach(() => localStorage.clear())

describe('FuoriCasaImpostazioni', () => {
  it('aperta da Tailscale dice l’indirizzo da aprire fuori casa', () => {
    render(<FuoriCasaImpostazioni origine="https://nas.tail1234.ts.net:8444" />)
    const sezione = screen.getByRole('region', { name: 'Da fuori casa' })
    expect(sezione).toHaveTextContent('https://nas.tail1234.ts.net:8444')
    expect(screen.getByRole('button', { name: '📋 Copia' })).toBeInTheDocument()
  })

  it('aperta da casa dice quello ricordato; senza, come trovarlo', () => {
    localStorage.setItem(CHIAVE_INDIRIZZO, 'https://nas.tail1234.ts.net:8444')
    const { unmount } = render(<FuoriCasaImpostazioni origine="http://192.168.1.13:8900" />)
    expect(screen.getByRole('region', { name: 'Da fuori casa' })).toHaveTextContent('https://nas.tail1234.ts.net:8444')
    unmount()
    localStorage.clear()
    render(<FuoriCasaImpostazioni origine="http://192.168.1.13:8900" />)
    expect(screen.getByRole('region', { name: 'Da fuori casa' })).toHaveTextContent('Ancora non lo so')
  })

  it('avvisa se il server di casa è collegato con un indirizzo che risponde solo dentro casa', () => {
    jellyfin('http://192.168.1.13:8899')
    const { unmount } = render(<FuoriCasaImpostazioni origine="https://nas.tail1234.ts.net:8444" />)
    expect(screen.getByRole('region', { name: 'Da fuori casa' })).toHaveTextContent('fuori la videoteca si vede ma i video non partono')
    unmount()
    jellyfin('https://nas.tail1234.ts.net:8920')
    render(<FuoriCasaImpostazioni origine="https://nas.tail1234.ts.net:8444" />)
    expect(screen.getByRole('region', { name: 'Da fuori casa' })).toHaveTextContent('si raggiunge anche da fuori')
  })
})
