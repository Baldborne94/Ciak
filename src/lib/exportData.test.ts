import { describe, it, expect, vi } from 'vitest'
import {
  TABELLE_ESPORTATE,
  costruisciEsportazione,
  esportaTutto,
  nomeFileEsportazione,
  riassuntoEsportazione,
} from './exportData'

// Un database finto che, come PostgREST, rifiuta di ordinare per una colonna
// che la tabella non ha. Le colonne sono quelle di supabase/schema*.sql.
const COLONNE: Record<string, string[]> = {
  user_titles: ['id', 'created_at'],
  user_diary: ['id', 'created_at'],
  user_lists: ['id', 'created_at'],
  user_list_items: ['id', 'added_at'],
  user_episodes: ['id', 'watched_at'],
  user_entities: ['id', 'created_at'],
  user_alerts: ['id', 'created_at'],
  user_trailers: ['id', 'created_at'],
  user_preferences: ['id', 'updated_at'],
  user_streaming: ['id', 'updated_at'],
  user_sottogeneri: ['id', 'updated_at'],
  user_continua_tolti: ['id', 'updated_at'],
}
vi.mock('./supabase', () => ({
  supabase: {
    from: (tabella: string) => {
      let colonna = ''
      const query = {
        select: () => query,
        eq: () => query,
        order: (c: string) => ((colonna = c), query),
        // Una riga per tabella: la prima pagina, poi nient'altro.
        range: async (da: number) =>
          COLONNE[tabella]?.includes(colonna)
            ? { data: da === 0 ? [{ id: `${tabella}-1` }] : [], error: null }
            : { data: null, error: { message: `column ${tabella}.${colonna} does not exist` } },
      }
      return query
    },
  },
}))
vi.mock('./schemaVersion', () => ({ leggiSchema: async () => ({ stato: 'aggiornato', versione: 26 }) }))

const UTENTE = { id: 'u1', email: 'spettatore@ciak.test' }
const QUANDO = new Date('2026-08-30T21:00:00Z')

describe('costruisciEsportazione', () => {
  it('conta le righe di tutte le tabelle, non solo della prima', () => {
    const dati = costruisciEsportazione(
      UTENTE,
      { user_titles: [{ id: 1 }, { id: 2 }], user_diary: [{ id: 3 }] },
      [],
      16,
      QUANDO,
    )
    expect(dati.righeTotali).toBe(3)
    expect(dati.esportatoIl).toBe('2026-08-30T21:00:00.000Z')
    expect(dati.schema).toBe(16)
  })

  it('scrive nel file quali tabelle non è riuscito a leggere', () => {
    // Il punto di tutta la funzione: un backup incompleto deve dichiararsi
    // tale dentro il file, non solo in un messaggio a schermo che si perde.
    const dati = costruisciEsportazione(
      UTENTE,
      { user_titles: [{ id: 1 }] },
      [{ tabella: 'user_trailers', errore: 'relation does not exist' }],
      15,
      QUANDO,
    )
    expect(dati.problemi).toHaveLength(1)
    expect(dati.problemi[0].tabella).toBe('user_trailers')
  })

  it('resta leggibile una volta passato da JSON', () => {
    // È il vero formato del backup: se un campo non sopravvive al giro, il
    // file scaricato non vale niente.
    const dati = costruisciEsportazione(UTENTE, { user_titles: [{ id: 1 }] }, [], 16, QUANDO)
    const riletto = JSON.parse(JSON.stringify(dati))
    expect(riletto.formato).toBe('ciak-export')
    expect(riletto.versione).toBe(1)
    expect(riletto.tabelle.user_titles[0].id).toBe(1)
    expect(riletto.utente.id).toBe('u1')
  })
})

describe('TABELLE_ESPORTATE', () => {
  it('non include cache, contatori e iscrizioni push', () => {
    // Sono dati ricostruibili o legati a un singolo dispositivo: in un backup
    // fanno solo peso.
    const escluse = ['user_song_cache', 'ai_usage', 'push_subscriptions', 'user_server_casa']
    for (const t of escluse) expect(TABELLE_ESPORTATE).not.toContain(t)
  })

  it('include tutto ciò che l utente ha scritto a mano', () => {
    for (const t of ['user_titles', 'user_diary', 'user_lists', 'user_list_items']) {
      expect(TABELLE_ESPORTATE).toContain(t)
    }
  })
})

describe('nomeFileEsportazione', () => {
  it('mette la data in testa, così i backup si ordinano da soli', () => {
    expect(nomeFileEsportazione(QUANDO)).toBe('ciak-backup-2026-08-30.json')
  })
})

describe('riassuntoEsportazione', () => {
  it('dice quante righe e da quante tabelle, al singolare quando è una', () => {
    const una = costruisciEsportazione(UTENTE, { user_titles: [{ id: 1 }] }, [], 16, QUANDO)
    expect(riassuntoEsportazione(una)).toBe('1 riga da 1 tabella.')

    const tante = costruisciEsportazione(
      UTENTE,
      { user_titles: [{ id: 1 }, { id: 2 }], user_diary: [] },
      [],
      16,
      QUANDO,
    )
    expect(riassuntoEsportazione(tante)).toBe('2 righe da 2 tabelle.')
  })

  it('nomina le tabelle mancanti invece di dire solo "fatto"', () => {
    const dati = costruisciEsportazione(
      UTENTE,
      { user_titles: [{ id: 1 }] },
      [{ tabella: 'user_trailers', errore: 'boom' }],
      15,
      QUANDO,
    )
    expect(riassuntoEsportazione(dati)).toContain('user_trailers')
  })
})

// Il backup ordinava tutto per `created_at`, che sei tabelle su dodici non
// hanno: la videoteca, gli episodi visti, gli elementi delle liste… mancavano
// da ogni backup, scritti solo fra i «problemi» del file.
describe('esportaTutto', () => {
  it('porta via tutte le tabelle, anche quelle senza la data di creazione', async () => {
    const dati = await esportaTutto(UTENTE, QUANDO)
    expect(dati.problemi).toEqual([])
    expect(Object.keys(dati.tabelle).sort()).toEqual([...TABELLE_ESPORTATE].sort())
    expect(dati.tabelle.user_streaming).toHaveLength(1)
  })
})
