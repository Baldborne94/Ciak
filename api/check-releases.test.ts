import { describe, it, expect } from 'vitest'
import { cronAuthError, dataDaSalvare, dataDaTmdb, episodiDaAvvisare } from './check-releases'

// Questo endpoint scrive nel database con la chiave service_role (aggira la
// RLS) e manda notifiche a tutti gli utenti. L'autorizzazione è l'unica cosa
// che lo separa da chiunque: merita test propri.

const SEGRETO = 'segreto-del-cron'

describe('cronAuthError', () => {
  it('lascia passare la richiesta del cron con il segreto giusto', () => {
    expect(cronAuthError(SEGRETO, `Bearer ${SEGRETO}`)).toBeNull()
  })

  it('rifiuta quando il segreto non è configurato, invece di aprire a tutti', () => {
    // Il bug che questo test blocca: prima l'autorizzazione era condizionata
    // alla presenza del segreto, quindi una variabile dimenticata su Vercel
    // lasciava l'endpoint aperto in silenzio.
    expect(cronAuthError(undefined, `Bearer ${SEGRETO}`)?.status).toBe(503)
    expect(cronAuthError('', `Bearer ${SEGRETO}`)?.status).toBe(503)
  })

  it('rifiuta una richiesta senza intestazione', () => {
    expect(cronAuthError(SEGRETO, undefined)?.status).toBe(401)
  })

  it('rifiuta un segreto sbagliato', () => {
    expect(cronAuthError(SEGRETO, 'Bearer sbagliato')?.status).toBe(401)
  })

  it('non accetta il segreto senza lo schema Bearer', () => {
    expect(cronAuthError(SEGRETO, SEGRETO)?.status).toBe(401)
  })

  it('non si lascia ingannare da un segreto che è solo un prefisso', () => {
    expect(cronAuthError(SEGRETO, `Bearer ${SEGRETO}-in-piu`)?.status).toBe(401)
    expect(cronAuthError(SEGRETO, 'Bearer segreto')?.status).toBe(401)
  })

  it('gestisce l intestazione ripetuta prendendo la prima', () => {
    expect(cronAuthError(SEGRETO, [`Bearer ${SEGRETO}`, 'Bearer altro'])).toBeNull()
    expect(cronAuthError(SEGRETO, ['Bearer sbagliato'])?.status).toBe(401)
  })

  it('il messaggio a segreto mancante dice cosa configurare', () => {
    // Se il cron smette di partire, il motivo dev'essere leggibile subito.
    expect(cronAuthError(undefined, undefined)?.error).toContain('CRON_SECRET')
  })
})

describe('le date degli avvisi si rileggono da TMDB', () => {
  it('prende la data giusta per il tipo, e solo se è una data', () => {
    expect(dataDaTmdb({ release_date: '2026-12-18' }, 'movie')).toBe('2026-12-18')
    expect(dataDaTmdb({ first_air_date: '2027-03-01', release_date: 'x' }, 'tv')).toBe('2027-03-01')
    expect(dataDaTmdb({ release_date: '' }, 'movie')).toBeNull()
    expect(dataDaTmdb({}, 'movie')).toBeNull()
  })

  it('aggiorna un avviso senza data o rinviato, non tocca quello uguale né cancella una data', () => {
    // Il caso che mancava: un capitolo annunciato salvato senza data non
    // avvisava mai, anche dopo che TMDB l'aveva fissata.
    expect(dataDaSalvare(null, '2026-12-18')).toBe('2026-12-18')
    expect(dataDaSalvare('2026-05-01', '2026-12-18')).toBe('2026-12-18')
    expect(dataDaSalvare('2026-12-18', '2026-12-18')).toBeNull()
    expect(dataDaSalvare('2026-12-18', null)).toBeNull()
  })
})

describe('episodiDaAvvisare', () => {
  const IERI = '2026-11-29'
  const riga = (user_id: string, tmdb_id: number, stagione: number | null, episodio: number | null, titolo = 'Shōgun') => ({ user_id, tmdb_id, stagione, episodio, titolo })
  const righe = [riga('ale', 126308, 1, 1), riga('ale', 126308, 1, 2), riga('ale', 87108, 1, 5, 'Chernobyl'), riga('bea', 126308, 1, 3)]

  it('l’episodio uscito ieri che nella videoteca non c’è, per chi ha la serie, col suo nome', () => {
    const ultimi = new Map([[126308, { season_number: 1, episode_number: 3, air_date: IERI, name: 'Domani è un altro giorno' }]])
    // Bea ce l'ha già, Ale no.
    expect(episodiDaAvvisare(righe, ultimi, IERI)).toEqual([{ user_id: 'ale', tmdb_id: 126308, titolo: 'Shōgun', sigla: 'S1E3', nome: 'Domani è un altro giorno' }])
  })

  it('uscito un altro giorno non si avvisa (si avvisa una volta sola); gli speciali neanche', () => {
    expect(episodiDaAvvisare(righe, new Map([[126308, { season_number: 1, episode_number: 3, air_date: '2026-11-20' }]]), IERI)).toEqual([])
    expect(episodiDaAvvisare(righe, new Map([[126308, { season_number: 0, episode_number: 9, air_date: IERI }]]), IERI)).toEqual([])
  })

  it('una stagione nuova conta come episodio nuovo; una serie finita da tempo no', () => {
    const ultimi = new Map([
      [126308, { season_number: 2, episode_number: 1, air_date: IERI }],
      [87108, { season_number: 1, episode_number: 5, air_date: IERI }],
    ])
    expect(episodiDaAvvisare(righe, ultimi, IERI).map((e) => `${e.user_id} ${e.sigla}`)).toEqual(['ale S2E1', 'bea S2E1'])
  })
})

