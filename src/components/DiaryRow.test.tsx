import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import DiaryRow from './DiaryRow'
import type { TimelineItem } from '../lib/diaryTimeline'
import type { DiaryEntry, UserTitle } from '../lib/types'

const entry: DiaryEntry = {
  id: 'd1',
  user_id: 'u',
  tmdb_id: 1396,
  media_type: 'anime',
  title: 'Frieren',
  poster_path: null,
  watched_on: '2026-03-10',
  rating: 4,
  note: 'Malinconico e bellissimo',
  created_at: '2026-03-10T20:00:00Z',
}

const record: UserTitle = {
  id: 't1',
  user_id: 'u',
  tmdb_id: 348,
  media_type: 'movie',
  title: 'Alien',
  poster_path: null,
  status: 'watched',
  is_favorite: false,
  personal_rating: null,
  notes: null,
  watched_at: '2026-03-10T20:00:00Z',
  genre_ids: [],
  rewatch: false,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

const vocDiario: TimelineItem = { kind: 'diary', date: entry.watched_on, entry }
const vocVisto: TimelineItem = { kind: 'watched', date: '2026-03-10', record }

const monta = (ui: ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>)

describe('DiaryRow', () => {
  it('una voce del diario mostra la nota, porta alla scheda e si rimuove', async () => {
    const onRimuovi = vi.fn()
    monta(<DiaryRow item={vocDiario} voto={4} onVoto={() => {}} onRimuovi={onRimuovi} />)
    expect(screen.getByText('Malinconico e bellissimo')).toBeInTheDocument()
    // Anime e cartoni stanno su TMDB come serie: la scheda è quella di /tv.
    expect(screen.getByRole('link', { name: 'Frieren' })).toHaveAttribute('href', '/title/tv/1396')
    await userEvent.click(screen.getByRole('button', { name: 'Rimuovi dal diario' }))
    expect(onRimuovi).toHaveBeenCalledOnce()
  })

  it('i bollini «Visto» e «rivisto» compaiono solo quando servono', () => {
    const { rerender } = monta(<DiaryRow item={vocDiario} voto={4} onVoto={() => {}} />)
    expect(screen.queryByText('✓ Visto')).not.toBeInTheDocument()
    expect(screen.queryByText('🔁 rivisto')).not.toBeInTheDocument()

    rerender(
      <MemoryRouter>
        <DiaryRow item={vocDiario} voto={4} visto visioni={3} onVoto={() => {}} />
      </MemoryRouter>,
    )
    expect(screen.getByText('✓ Visto')).toHaveAttribute('title', 'Segnato come visto nella tua collezione')
    expect(screen.getByText('🔁 rivisto')).toHaveAttribute('title', '3 visioni registrate')
  })

  it('un titolo segnato "Visto" senza voce di diario non si rimuove da qui', () => {
    monta(<DiaryRow item={vocVisto} voto={null} onVoto={() => {}} />)
    expect(screen.getByText('✓ Visto')).toHaveAttribute(
      'title',
      'Segnato come visto (senza recensione nel diario)',
    )
    expect(screen.getByRole('link', { name: 'Alien' })).toHaveAttribute('href', '/title/movie/348')
    expect(screen.queryByRole('button', { name: 'Rimuovi dal diario' })).not.toBeInTheDocument()
  })
})
