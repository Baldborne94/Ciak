import { describe, it, expect, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CustodiaAperta from './CustodiaAperta'
import type { Custodia, Disco } from '../lib/negozio'
import { custodia as custodiaDiProva } from '../lib/negozioProva'
import { getRetroCustodia } from '../lib/tmdb'

// Il retro si chiede al catalogo: qui una risposta finta, il resto di tmdb vero.
vi.mock('../lib/tmdb', async (originale) => ({
  ...(await originale<typeof import('../lib/tmdb')>()),
  // Gli episodi di una stagione, per il libretto del suo disco.
  getSeason: vi.fn(async (_tv: number, n: number) =>
    ['L’arrivo', 'La battaglia', 'Il ritorno'].map((name, i) => ({ id: n * 100 + i, episodeNumber: i + 1, name, overview: 'Spoiler!', airDate: null, runtime: 50, voteAverage: 0, stillPath: null })),
  ),
  getRetroCustodia: vi.fn(async () => ({ trama: 'Nello spazio nessuno può sentirti urlare.', slogan: 'Il nono passeggero', immagine: '/nostromo.jpg', durata: 117, trailer: 'LjLamj-b0I8' })),
  // La saga di Alien: tre film usciti e uno annunciato.
  getCollection: vi.fn(async () => ({
    id: 8091,
    name: 'Alien Collection',
    overview: null,
    posterPath: null,
    backdropPath: null,
    items: [
      [348, 'Alien', '1979-05-25'],
      [679, 'Aliens', '1986-07-18'],
      [8077, 'Alien³', '1992-05-22'],
      [8078, 'Alien - La clonazione', '1997-11-12'],
      [9999, 'Alien: il ritorno', '2099-01-01'],
    ].map(([id, title, releaseDate]) => ({ id, mediaType: 'movie', title, originalTitle: title, overview: '', posterPath: null, backdropPath: null, releaseDate, voteAverage: 0, genreIds: [], originalLanguage: 'en' })),
  })),
}))

// La custodia presa dallo scaffale: prima si apre, poi si clicca il disco. Il
// disco non deve partire da una custodia chiusa, né due volte.

const custodia = (campi: Partial<Custodia> = {}, disco: Partial<Disco> = {}) =>
  custodiaDiProva('Alien', { id: 'loc-alien', anno: '1979', generi: [27], poster: '/alien.jpg', ...campi }, { videoId: 'loc-alien', file: 'Alien.1979.mp4', ...disco })

function prendi(c = custodia()) {
  const onGuarda = vi.fn()
  const onChiudi = vi.fn()
  render(<CustodiaAperta custodia={c} generi={['Horror']} onChiudi={onChiudi} onGuarda={onGuarda} />)
  return { onGuarda, onChiudi }
}

describe('CustodiaAperta', () => {
  it('si annuncia col titolo, e dice che film è', () => {
    prendi()
    const finestra = screen.getByRole('dialog', { name: 'Alien' })
    expect(finestra).toHaveTextContent('Film · 1979 · Horror')
    expect(screen.getByRole('status')).toHaveTextContent('Clicca la custodia per aprirla.')
  })

  it('dice il sottogenere e lo lascia scegliere, se chi la apre sa dove salvarlo', async () => {
    const onSottogenere = vi.fn().mockResolvedValue(undefined)
    render(<CustodiaAperta custodia={custodia({ chiavi: ['movie-348'], parole: ['monster'] })} generi={['Horror']} onChiudi={vi.fn()} onGuarda={vi.fn()} onSottogenere={onSottogenere} />)
    const finestra = screen.getByRole('dialog', { name: 'Alien' })
    expect(finestra).toHaveTextContent('Sottogenere: Creature (dalle parole chiave di TMDB)')
    await userEvent.click(within(finestra).getByRole('button', { name: '✎ Scegli' }))
    await userEvent.click(within(finestra).getByRole('button', { name: 'Body horror' }))
    await userEvent.click(within(finestra).getByRole('button', { name: 'Salva' }))
    expect(onSottogenere).toHaveBeenCalledWith('Body horror')
  })

  it('senza dove salvarlo, il sottogenere non c’è', () => {
    prendi()
    expect(screen.queryByText(/Sottogenere:/)).toBeNull()
  })

  it('chiusa, il disco non si prende', async () => {
    const { onGuarda } = prendi()
    const disco = screen.getByRole('button', { name: '▶ Guarda «Alien»' })
    expect(disco).toBeDisabled()
    await userEvent.click(disco)
    expect(onGuarda).not.toHaveBeenCalled()
  })

  it('aperta la custodia, il focus va sul disco e il disco fa partire il film', async () => {
    const c = custodia()
    const { onGuarda } = prendi(c)
    await userEvent.click(screen.getByRole('button', { name: 'Apri la custodia' }))
    const disco = screen.getByRole('button', { name: '▶ Guarda «Alien»' })
    expect(disco).toBeEnabled()
    expect(disco).toHaveFocus()
    expect(screen.getByRole('status')).toHaveTextContent('Clicca il disco per guardarlo.')

    await userEvent.click(disco)
    expect(screen.getByRole('status')).toHaveTextContent('Il disco va in sala…')
    await waitFor(() => expect(onGuarda).toHaveBeenCalledWith(c.disco))
  })

  it('due clic sul disco fanno partire il film una volta sola', async () => {
    const { onGuarda } = prendi()
    await userEvent.click(screen.getByRole('button', { name: 'Apri la custodia' }))
    await userEvent.dblClick(screen.getByRole('button', { name: '▶ Guarda «Alien»' }))
    await waitFor(() => expect(onGuarda).toHaveBeenCalled())
    expect(onGuarda).toHaveBeenCalledTimes(1)
  })

  it('chi ha chiesto meno animazioni non aspetta il disco che gira', async () => {
    const matchMedia = vi.fn().mockReturnValue({ matches: true })
    vi.stubGlobal('matchMedia', matchMedia)
    try {
      const { onGuarda } = prendi()
      await userEvent.click(screen.getByRole('button', { name: 'Apri la custodia' }))
      await userEvent.click(screen.getByRole('button', { name: '▶ Guarda «Alien»' }))
      // Subito, senza attese.
      expect(onGuarda).toHaveBeenCalledTimes(1)
      expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('una serie dice quale episodio c’è sul disco; un film lasciato a metà si riprende', () => {
    prendi(custodia({ titolo: 'Shōgun', tipo: 'serie' }, { titolo: 'Shōgun', episodio: 'S1E2' }))
    expect(screen.getByRole('dialog', { name: 'Shōgun' })).toHaveTextContent('Sul disco: S1E2')
    expect(screen.getByRole('button', { name: '▶ Guarda «Shōgun» · S1E2' })).toBeInTheDocument()
  })

  it('un film lasciato a metà lo dice, e il disco lo riprende', () => {
    prendi(custodia({}, { stato: 'riprendi' }))
    expect(screen.getByText('Lasciato a metà')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '▶ Riprendi «Alien»' })).toBeInTheDocument()
  })

  it('dice chi l’ha diretto e chi c’è, quando si sa; di una serie, di chi è', () => {
    prendi(custodia({ registi: ['Ridley Scott'], attori: ['Sigourney Weaver', 'Tom Skerritt', 'John Hurt', 'Ian Holm'] }))
    const finestra = screen.getByRole('dialog', { name: 'Alien' })
    expect(finestra).toHaveTextContent('Regia di Ridley Scott')
    // I primi tre: l'elenco intero sta nella scheda del titolo.
    expect(finestra).toHaveTextContent('Con Sigourney Weaver, Tom Skerritt, John Hurt')
    expect(finestra).not.toHaveTextContent('Ian Holm')
  })

  it('senza regista né attori non lascia righe vuote', () => {
    prendi()
    expect(screen.getByRole('dialog')).not.toHaveTextContent(/Regia di|Con /)
  })

  it('un cofanetto ha un disco per film: il primo clic lo sceglie, il secondo lo guarda', async () => {
    const dischi: Disco[] = [
      { videoId: 'loc-a1', file: 'Alien.mp4', titoloLettore: 'Alien', titolo: 'Alien', anno: '1979', episodio: null, stato: 'visto', poster: '/a1.jpg' },
      { videoId: 'loc-a2', file: 'Aliens.mp4', titoloLettore: 'Aliens', titolo: 'Aliens', anno: '1986', episodio: null, stato: 'nuovo', poster: null },
      { videoId: 'loc-a3', file: 'Alien3.mp4', titoloLettore: 'Alien³', titolo: 'Alien³', anno: '1992', episodio: null, stato: 'nuovo', poster: '/a3.jpg' },
    ]
    const { onGuarda } = prendi(custodia({ id: 'saga-8091', titolo: 'Alien', tipo: 'cofanetto', dischi, disco: dischi[1] }))
    const finestra = screen.getByRole('dialog', { name: 'Alien' })
    expect(finestra).toHaveTextContent('Cofanetto · 3 film · 1979–1992')
    // L'elenco dei film, coi visti.
    expect(within(finestra).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Alien · 1979 · ✓ Visto', 'Aliens · 1986', 'Alien³ · 1992'])

    await userEvent.click(screen.getByRole('button', { name: 'Apri la custodia' }))
    expect(screen.getByRole('status')).toHaveTextContent('Clicca un disco per sapere di cosa parla, di nuovo per guardarlo.')
    // Il focus va sul primo film non ancora visto: Invio lo sceglie, Invio di nuovo lo guarda.
    expect(screen.getByRole('button', { name: 'Scegli il disco «Aliens»' })).toHaveFocus()
    // Ma si può scegliere un altro disco: il primo clic non fa partire niente.
    await userEvent.click(screen.getByRole('button', { name: 'Scegli il disco «Alien»' }))
    expect(onGuarda).not.toHaveBeenCalled()
    expect(screen.getByRole('region', { name: 'Disco 1: Alien' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '▶ Riguarda «Alien»' }))
    await waitFor(() => expect(onGuarda).toHaveBeenCalledWith(dischi[0]))
    expect(onGuarda).toHaveBeenCalledTimes(1)
  })

  it('un cofanetto si guarda di fila: dal film a metà, anche da chiusa; un film solo non ha il pulsante', async () => {
    const dischi: Disco[] = [
      { videoId: 'loc-f4', file: 'Fast4.mkv', titoloLettore: 'Fast & Furious', titolo: 'Fast & Furious', anno: '2009', episodio: null, stato: 'visto', poster: null },
      { videoId: 'loc-f5', file: 'Fast5.mkv', titoloLettore: 'Fast & Furious 5', titolo: 'Fast & Furious 5', anno: '2011', episodio: null, stato: 'nuovo', poster: null },
      { videoId: 'loc-f6', file: 'Fast6.mkv', titoloLettore: 'Fast & Furious 6', titolo: 'Fast & Furious 6', anno: '2013', episodio: null, stato: 'riprendi', poster: null },
    ]
    const { onGuarda } = prendi(custodia({ id: 'saga-9485', titolo: 'Fast & Furious', tipo: 'cofanetto', dischi, disco: dischi[1] }))
    const diFila = screen.getByRole('button', { name: '▶ Guarda di fila' })
    expect(diFila).toHaveAttribute('title', 'Da «Fast & Furious 6», poi gli altri uno dopo l’altro')
    await userEvent.click(diFila)
    await waitFor(() => expect(onGuarda).toHaveBeenCalledWith(dischi[2]))
    expect(onGuarda).toHaveBeenCalledTimes(1)
    cleanup()

    prendi()
    expect(screen.queryByRole('button', { name: '▶ Guarda di fila' })).toBeNull()
  })

  it('una serie con più stagioni ha un disco per stagione: il primo clic lo sceglie e il libretto ne mostra gli episodi, il secondo lo guarda', async () => {
    const d = (videoId: string, stagione: number, episodio: string, stato: Disco['stato']): Disco => ({
      videoId,
      file: `${videoId}.mkv`,
      titoloLettore: `The Last Kingdom · ${episodio}`,
      titolo: 'The Last Kingdom',
      anno: '2015',
      episodio,
      stato,
      poster: '/tlk.jpg',
      stagione,
    })
    const dischi = [d('t11', 1, 'S1E1', 'visto'), d('t23', 2, 'S2E3', 'riprendi'), d('t31', 3, 'S3E1', 'nuovo')]
    const { onGuarda } = prendi(custodia({ id: 'tv-63333', titolo: 'The Last Kingdom', anno: '2015', tipo: 'serie', dischi, disco: dischi[1], chiavi: ['tv-63333'] }))
    const finestra = screen.getByRole('dialog', { name: 'The Last Kingdom' })
    expect(finestra).toHaveTextContent('Serie · 3 stagioni · 2015')
    expect(within(finestra).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Stagione 1 · ✓ Vista',
      'Stagione 2 · da qui: S2E3, lasciato a metà',
      'Stagione 3 · da S3E1',
    ])

    await userEvent.click(screen.getByRole('button', { name: 'Apri la custodia' }))
    expect(screen.getByRole('status')).toHaveTextContent('Clicca il disco di una stagione per vederne gli episodi, di nuovo per guardarla.')
    // Il focus va sul disco da cui continuare, segnato.
    const daVedere = screen.getByRole('button', { name: 'Scegli il disco «Stagione 2»' })
    expect(daVedere).toHaveFocus()
    expect(daVedere).toHaveAttribute('data-da-vedere')
    // Si prende la terza stagione: nel libretto i suoi episodi, il prossimo segnato, senza trame.
    await userEvent.click(screen.getByRole('button', { name: 'Scegli il disco «Stagione 3»' }))
    expect(onGuarda).not.toHaveBeenCalled()
    const stagione = screen.getByRole('region', { name: 'Disco 3: Stagione 3' })
    expect(stagione).toHaveTextContent('Disco 3 di 3 · da qui: S3E1')
    const elenco = await within(stagione).findByRole('list', { name: 'Episodi della stagione' })
    expect(within(elenco).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['1. L’arrivo', '2. La battaglia', '3. Il ritorno'])
    expect(within(elenco).getAllByRole('listitem')[0]).toHaveAttribute('aria-current', 'true')
    expect(stagione).not.toHaveTextContent('Spoiler!')
    // Il secondo clic la guarda.
    await userEvent.click(screen.getByRole('button', { name: '▶ Guarda «The Last Kingdom» · S3E1' }))
    await waitFor(() => expect(onGuarda).toHaveBeenCalledWith(dischi[2]))
  })

  it('il disco di una stagione si sceglie anche dal libretto, e si torna a tutte le stagioni', async () => {
    const dischi = [1, 2].map((n): Disco => ({ videoId: `s${n}`, file: `s${n}.mkv`, titoloLettore: 'X', titolo: 'Dark', anno: '2017', episodio: `S${n}E1`, stato: 'nuovo', poster: null, stagione: n }))
    prendi(custodia({ titolo: 'Dark', tipo: 'serie', dischi, disco: dischi[0], chiavi: ['tv-70523'] }))
    await userEvent.click(within(screen.getByRole('list', { name: 'Stagioni della serie' })).getByRole('button', { name: /Stagione 2/ }))
    expect(await screen.findByRole('list', { name: 'Episodi della stagione' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '← Tutte le stagioni' }))
    expect(screen.getByRole('list', { name: 'Stagioni della serie' })).toBeInTheDocument()
  })

  it('senza locandina la custodia porta il titolo', () => {
    prendi(custodia({ poster: null }))
    expect(screen.getByRole('button', { name: 'Apri la custodia' })).toHaveTextContent('Alien')
  })

  it('si rimette sullo scaffale col pulsante e con Esc: prima si richiude, poi torna al suo posto', async () => {
    const { onChiudi } = prendi()
    await userEvent.click(screen.getByRole('button', { name: 'Apri la custodia' }))
    await userEvent.click(screen.getByRole('button', { name: 'Rimetti sullo scaffale' }))
    // Non sparisce di colpo: si richiude, e il disco non si prende più.
    expect(onChiudi).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('La custodia torna sullo scaffale…')
    expect(screen.getByRole('button', { name: 'Apri la custodia' })).toBeEnabled()
    await waitFor(() => expect(onChiudi).toHaveBeenCalledTimes(1), { timeout: 2000 })
  })

  it('aperta, la si può anche solo richiudere', async () => {
    prendi()
    expect(screen.queryByRole('button', { name: '▭ Chiudi la custodia' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Apri la custodia' }))
    await userEvent.click(screen.getByRole('button', { name: '▭ Chiudi la custodia' }))
    expect(screen.getByRole('button', { name: 'Apri la custodia' })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Guarda «Alien»/ })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('Clicca la custodia per aprirla.')
    expect(screen.queryByRole('button', { name: '▭ Chiudi la custodia' })).toBeNull()
  })

  // Dal NAS: rimessa a posto svaniva a mezz'aria. Ora vola dal suo posto sullo
  // scaffale e ci torna, e il posto intanto resta vuoto.
  it('arriva dal suo posto sullo scaffale, che resta vuoto finché non ci torna', async () => {
    const posto = document.createElement('button')
    posto.setAttribute('data-custodia-id', 'loc-alien')
    document.body.appendChild(posto)
    const misura = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const r = this === posto ? { left: 100, top: 200, width: 50, height: 72 } : { left: 200, top: 50, width: 800, height: 506 }
      return { ...r, x: r.left, y: r.top, right: r.left + r.width, bottom: r.top + r.height, toJSON() {} } as DOMRect
    })
    try {
      const { onChiudi } = prendi()
      expect(posto.style.visibility).toBe('hidden')
      // Parte dal posto: il centro dello scaffale meno quello della custodia in mano.
      const volo = screen.getByRole('button', { name: 'Apri la custodia' }).closest<HTMLElement>('[style*="--dx"]')
      expect(volo?.style.getPropertyValue('--dx')).toMatch(/^-?\d+px$/)
      await userEvent.click(screen.getByRole('button', { name: 'Rimetti sullo scaffale' }))
      await waitFor(() => expect(onChiudi).toHaveBeenCalledTimes(1), { timeout: 2000 })
      cleanup()
      // Posata, il suo posto non è più vuoto.
      expect(posto.style.visibility).toBe('')
    } finally {
      misura.mockRestore()
      posto.remove()
    }
  })

  it('con Esc lo stesso, e una volta sola anche premendolo due volte', async () => {
    const { onChiudi } = prendi()
    await userEvent.keyboard('{Escape}')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(onChiudi).toHaveBeenCalledTimes(1), { timeout: 2000 })
    await new Promise((fatto) => setTimeout(fatto, 700))
    expect(onChiudi).toHaveBeenCalledTimes(1)
  })

  it('chi ha chiesto meno animazioni la rimette subito', async () => {
    const prima = window.matchMedia
    window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
    try {
      const { onChiudi } = prendi()
      await userEvent.click(screen.getByRole('button', { name: 'Rimetti sullo scaffale' }))
      expect(onChiudi).toHaveBeenCalledTimes(1)
    } finally {
      window.matchMedia = prima
    }
  })

  it('si gira: sul retro, come su un Blu-ray, la trama, lo slogan, un fotogramma, durata e generi', async () => {
    prendi(custodia({ chiavi: ['movie-348'], registi: ['Ridley Scott'] }))
    // Finché non la si gira il retro è nascosto anche a chi legge lo schermo.
    const retro = document.querySelector('section[aria-label="Retro della custodia"]') as HTMLElement
    expect(retro).toHaveAttribute('aria-hidden', 'true')
    // Prima di girarla il catalogo non si disturba.
    expect(getRetroCustodia).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: '↻ Gira la custodia' }))
    expect(getRetroCustodia).toHaveBeenCalledWith('movie', 348)
    await waitFor(() => expect(retro).toHaveTextContent('Nello spazio nessuno può sentirti urlare.'))
    expect(retro).not.toHaveAttribute('aria-hidden', 'true')
    expect(retro).toHaveTextContent('Il nono passeggero')
    expect(retro).toHaveTextContent('117 min')
    expect(retro).toHaveTextContent('Regia di Ridley Scott')
    expect(retro).toHaveTextContent('Horror')
    expect(retro.querySelector('img')?.getAttribute('src')).toContain('/nostromo.jpg')
    expect(screen.getByRole('status')).toHaveTextContent('Sul retro: di cosa parla.')
    // Girata non si apre: la copertina è dall'altra parte.
    expect(screen.getByRole('button', { name: 'Apri la custodia' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: '↺ Torna alla copertina' }))
    expect(screen.getByRole('button', { name: 'Apri la custodia' })).toBeEnabled()
  })

  it('aperta, girandola prima si richiude e solo dopo si gira', async () => {
    prendi()
    await userEvent.click(screen.getByRole('button', { name: 'Apri la custodia' }))
    expect(screen.getByRole('button', { name: /Guarda «Alien»/ })).toBeEnabled()
    await userEvent.click(screen.getByRole('button', { name: '↻ Gira la custodia' }))
    // Il coperchio si sta chiudendo: il disco non si prende più, ma la custodia
    // non è ancora girata. Insieme, a metà giro, le facce si accavallavano.
    expect(screen.getByRole('button', { name: /Guarda «Alien»/ })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('La custodia si richiude, e si gira…')
    expect(screen.queryByRole('region', { name: 'Retro della custodia' })).toBeNull()
    // Nel frattempo non la si riapre né la si gira due volte.
    expect(screen.getByRole('button', { name: 'Apri la custodia' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '↻ Gira la custodia' })).toBeDisabled()
    // Chiusa, si gira.
    expect(await screen.findByRole('region', { name: 'Retro della custodia' }, { timeout: 2000 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '↺ Torna alla copertina' })).toBeEnabled()
  })

  it('chiusa, si gira subito; e rigirata torna alla copertina', async () => {
    prendi()
    await userEvent.click(screen.getByRole('button', { name: '↻ Gira la custodia' }))
    expect(screen.getByRole('region', { name: 'Retro della custodia' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '↺ Torna alla copertina' }))
    expect(screen.queryByRole('region', { name: 'Retro della custodia' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Apri la custodia' })).toBeEnabled()
  })

  it('rimessa sullo scaffale mentre si richiude per girarsi, non si gira più', async () => {
    const { onChiudi } = prendi()
    await userEvent.click(screen.getByRole('button', { name: 'Apri la custodia' }))
    await userEvent.click(screen.getByRole('button', { name: '↻ Gira la custodia' }))
    await userEvent.click(screen.getByRole('button', { name: 'Rimetti sullo scaffale' }))
    await waitFor(() => expect(onChiudi).toHaveBeenCalledTimes(1), { timeout: 2000 })
    expect(screen.queryByRole('region', { name: 'Retro della custodia' })).toBeNull()
  })

  // Le tre parti di Memories: un film solo, con un disco per parte.
  it('un film in più parti si chiama film, e ogni disco è una parte: si sceglie e si guarda', async () => {
    const parte = (n: number, nome: string): Disco => ({
      videoId: `jf-m${n}`, file: `Memories (1995) - 0${n} - ${nome}.mkv`, titoloLettore: `Memories · 0${n} - ${nome}`, titolo: `Memories · 0${n} - ${nome}`,
      anno: '1995', episodio: null, stato: n === 1 ? 'visto' : 'nuovo', poster: '/m.jpg', chiave: 'movie-42994', parte: `Parte ${n} · ${nome}`,
    })
    const dischi = [parte(1, 'Magnetic Rose'), parte(2, 'Stink Bomb'), parte(3, 'Cannon Fodder')]
    const { onGuarda } = prendi(custodia({ titolo: 'Memories', tipo: 'cofanetto', parti: true, chiavi: ['movie-42994'], dischi, disco: dischi[1] }))
    expect(screen.getByRole('dialog', { name: 'Memories' })).toHaveTextContent('Film in 3 parti')
    expect(within(screen.getByRole('list', { name: 'Parti del film' })).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Parte 1 · Magnetic Rose · ✓ Visto',
      'Parte 2 · Stink Bomb',
      'Parte 3 · Cannon Fodder',
    ])
    await userEvent.click(screen.getByRole('button', { name: 'Apri la custodia' }))
    await userEvent.click(screen.getByRole('button', { name: 'Scegli il disco «Memories · 03 - Cannon Fodder»' }))
    expect(onGuarda).not.toHaveBeenCalled()
    expect(within(screen.getByRole('region', { name: /^Disco 3/ })).getByRole('button', { name: '▶ Guarda questa parte' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '▶ Guarda «Memories · 03 - Cannon Fodder»' }))
    await waitFor(() => expect(onGuarda).toHaveBeenCalledWith(dischi[2]), { timeout: 2000 })
  })

  it('il retro di un film in più parti è la sua trama, non un elenco di dischi', async () => {
    const dischi = [1, 2].map((n): Disco => ({ videoId: `m${n}`, file: `M - 0${n}.mkv`, titoloLettore: `M · 0${n}`, titolo: `M · 0${n}`, anno: null, episodio: null, stato: 'nuovo', poster: null, chiave: 'movie-42994', parte: `Parte ${n}` }))
    prendi(custodia({ titolo: 'Memories', tipo: 'cofanetto', parti: true, chiavi: ['movie-42994'], dischi, disco: dischi[0] }))
    await userEvent.click(screen.getByRole('button', { name: '↻ Gira la custodia' }))
    expect(await screen.findByLabelText('Trama')).toHaveTextContent('Nello spazio nessuno può sentirti urlare.')
    expect(screen.getByRole('region', { name: 'Retro della custodia' })).toHaveTextContent('2 parti')
  })

  it('scelto un disco del cofanetto, accanto c’è di cosa parla quel film, chi l’ha fatto e il suo trailer', async () => {
    vi.mocked(getRetroCustodia).mockClear()
    const dischi: Disco[] = [
      { ...custodiaDiProva('Alien', { anno: '1979' }).disco, videoId: 'loc-a1', chiave: 'movie-348', registi: ['Ridley Scott'], attori: ['Sigourney Weaver'] },
      { ...custodiaDiProva('Aliens', { anno: '1986' }).disco, videoId: 'loc-a2', chiave: 'movie-679', registi: ['James Cameron'], attori: [] },
    ]
    const { onGuarda } = prendi(custodia({ tipo: 'cofanetto', dischi, disco: dischi[0], chiavi: ['movie-348', 'movie-679'] }))
    // Anche dall'elenco accanto, a custodia chiusa.
    await userEvent.click(within(screen.getByRole('list', { name: 'Dischi del cofanetto' })).getByRole('button', { name: /Aliens/ }))
    const disco = screen.getByRole('region', { name: 'Disco 2: Aliens' })
    expect(disco).toHaveTextContent('Disco 2 di 2')
    expect(disco).toHaveTextContent('Regia di James Cameron')
    expect(await within(disco).findByLabelText('Trama del disco')).toHaveTextContent('Nello spazio nessuno può sentirti urlare.')
    expect(disco).toHaveTextContent('Il nono passeggero')
    expect(getRetroCustodia).toHaveBeenCalledWith('movie', 679)
    await userEvent.click(within(disco).getByRole('button', { name: '🎬 Guarda il trailer' }))
    expect(screen.getByTitle('Trailer di Aliens')).toBeInTheDocument()
    // Si guarda da qui, o si torna all'elenco.
    await userEvent.click(within(disco).getByRole('button', { name: '▶ Guarda questo film' }))
    await waitFor(() => expect(onGuarda).toHaveBeenCalledWith(dischi[1]))
  })

  it('un disco scelto torna all’elenco del cofanetto', async () => {
    const dischi = ['Alien', 'Aliens'].map((t, i) => ({ ...custodiaDiProva(t, { anno: String(1979 + 7 * i) }).disco, videoId: `loc-${i}` }))
    prendi(custodia({ tipo: 'cofanetto', dischi, disco: dischi[0] }))
    await userEvent.click(within(screen.getByRole('list', { name: 'Dischi del cofanetto' })).getByRole('button', { name: /^Alien ·/ }))
    // Un film non riconosciuto: si dice, senza chiedere niente.
    expect(screen.getByLabelText('Trama del disco')).toHaveTextContent('Questo film non è riconosciuto')
    await userEvent.click(screen.getByRole('button', { name: '← Tutto il cofanetto' }))
    expect(screen.queryByRole('region', { name: /^Disco 1/ })).toBeNull()
    expect(screen.getByRole('list', { name: 'Dischi del cofanetto' })).toBeInTheDocument()
  })

  it('sul retro di un cofanetto un disco si sceglie, e il retro diventa il suo', async () => {
    const dischi = [
      { ...custodiaDiProva('Alien', { anno: '1979' }).disco, videoId: 'loc-a1', chiave: 'movie-348' },
      { ...custodiaDiProva('Aliens', { anno: '1986' }).disco, videoId: 'loc-a2', chiave: 'movie-679' },
    ]
    prendi(custodia({ tipo: 'cofanetto', dischi, disco: dischi[0], chiavi: ['movie-348', 'movie-679'] }))
    await userEvent.click(screen.getByRole('button', { name: '↻ Gira la custodia' }))
    const retro = screen.getByRole('region', { name: 'Retro della custodia' })
    await userEvent.click(within(retro).getByRole('button', { name: /Disco 2 · Aliens/ }))
    expect(await within(retro).findByLabelText('Trama')).toHaveTextContent('Nello spazio nessuno può sentirti urlare.')
    expect(within(retro).getByRole('button', { name: '▶ Trailer' })).toBeInTheDocument()
    await userEvent.click(within(retro).getByRole('button', { name: '← Tutti i dischi' }))
    expect(retro).toHaveTextContent('Disco 1 · Alien (1979)')
  })

  it('il retro di un cofanetto elenca i dischi, senza chiedere niente al catalogo', async () => {
    vi.mocked(getRetroCustodia).mockClear()
    const dischi = ['Alien', 'Aliens'].map((t, i) => custodiaDiProva(t, { anno: String(1979 + 7 * i) }).disco)
    prendi(custodia({ tipo: 'cofanetto', dischi, disco: dischi[0], chiavi: ['movie-348', 'movie-679'] }))
    await userEvent.click(screen.getByRole('button', { name: '↻ Gira la custodia' }))
    const retro = screen.getByRole('region', { name: 'Retro della custodia' })
    expect(retro).toHaveTextContent('Disco 1 · Alien (1979)')
    expect(retro).toHaveTextContent('Disco 2 · Aliens (1986)')
    expect(retro).toHaveTextContent('2 film')
    expect(getRetroCustodia).not.toHaveBeenCalled()
  })

  it('di una serie dice gli episodi usciti che nella cartella mancano, e la stagione che non c’è', () => {
    render(
      <CustodiaAperta
        custodia={custodia({ tipo: 'serie' })}
        generi={[]}
        onChiudi={vi.fn()}
        onGuarda={vi.fn()}
        buchi={[
          { stagione: 1, totale: 8, nellaCartella: 6, mancanti: [4, 7] },
          { stagione: 3, totale: 6, nellaCartella: 0, mancanti: [1, 2, 3, 4, 5, 6] },
        ]}
      />,
    )
    const mancanti = screen.getByRole('list', { name: 'Episodi mancanti' })
    expect(mancanti).toHaveTextContent('Stagione 1: mancano gli ep. 4 e 7')
    expect(mancanti).toHaveTextContent('Stagione 3: uscita, ma nella cartella non c’è')
  })

  it('senza buchi non dice niente', () => {
    prendi()
    expect(screen.queryByRole('list', { name: 'Episodi mancanti' })).toBeNull()
  })

  it('un cofanetto di una saga incompleta ha i dischi vuoti dei film che mancano, e li mette in «Da vedere»', async () => {
    const dischi = [custodiaDiProva('Alien', { anno: '1979' }).disco, custodiaDiProva('Aliens', { anno: '1986' }).disco]
    const onDaVedere = vi.fn().mockResolvedValue(undefined)
    render(
      <CustodiaAperta
        custodia={custodia({ tipo: 'cofanetto', dischi, disco: dischi[0], chiavi: ['movie-348', 'movie-679'], saga: { id: 8091, nome: 'Alien Collection' } })}
        generi={[]}
        onChiudi={vi.fn()}
        onGuarda={vi.fn()}
        statoTitolo={(k) => (k === 'movie-8078' ? 'watched' : null)}
        onDaVedere={onDaVedere}
      />,
    )
    // Nella vaschetta, al loro posto; l'annunciato no.
    expect(await screen.findByRole('img', { name: 'Manca: Alien³' })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Manca: Alien: il ritorno' })).toBeNull()
    const mancano = screen.getByRole('list', { name: 'Film della saga che mancano' })
    expect(screen.getByText('Della saga «Alien» nella videoteca manca:')).toBeInTheDocument()
    // Già visto: lo si dice, niente pulsante.
    expect(within(mancano).getByText('Visto, ma qui non c’è')).toBeInTheDocument()
    await userEvent.click(within(mancano).getByRole('button', { name: 'Metti «Alien³» in Da vedere' }))
    expect(onDaVedere).toHaveBeenCalledWith(expect.objectContaining({ id: 8077, title: 'Alien³' }))
    expect(await within(mancano).findByText('✓ In «Da vedere»')).toBeInTheDocument()
  })

  it('senza saga non chiede niente al catalogo e non dice niente', () => {
    prendi()
    expect(screen.queryByRole('list', { name: 'Film della saga che mancano' })).toBeNull()
  })

  it('dal retro il trailer si guarda accanto alla custodia, e si chiude', async () => {
    prendi(custodia({ chiavi: ['movie-348'] }))
    await userEvent.click(screen.getByRole('button', { name: '↻ Gira la custodia' }))
    await userEvent.click(await screen.findByRole('button', { name: '▶ Trailer' }))
    const video = screen.getByTitle('Trailer di Alien')
    expect(video.getAttribute('src')).toContain('youtube.com/embed/LjLamj-b0I8')
    await userEvent.click(screen.getByRole('button', { name: '✕ Chiudi il trailer' }))
    expect(screen.queryByTitle('Trailer di Alien')).toBeNull()
  })

  it('dice in che reparto sta sugli scaffali, e ci porta', async () => {
    const onVai = vi.fn()
    render(<CustodiaAperta custodia={custodia()} generi={['Horror']} onChiudi={vi.fn()} onGuarda={vi.fn()} scaffale={{ reparto: 'Horror', onVai }} />)
    await userEvent.click(screen.getByRole('button', { name: '📍 Sullo scaffale: Horror' }))
    expect(onVai).toHaveBeenCalledTimes(1)
  })
})
