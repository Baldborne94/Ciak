import { expect, test, vi } from 'vitest'
import { catalogo } from './catalogo'
import type { VideoFile } from '../fileVideo'
import type { VoceStreaming } from '../streaming'
vi.mock('../tmdb', () => ({ posterUrl: () => null }))

test('mantiene le edizioni presenti su disco e scarta serie, video online e abbinamenti obsoleti', () => {
  const video = ['b', 'a', 'serie', 'online', 'ignoto'].map((id) => ({
    id,
    name: id + '.mkv',
    categoria: id === 'online' ? 'YouTube' : null,
  })) as VideoFile[]
  const archivio = new Map(
    ['a', 'b', 'serie', 'online', 'rimosso'].map((id) => [
      id,
      { titolo: 'Film', tmdb_id: 8, media_type: id === 'serie' ? 'tv' : 'movie' } as VoceStreaming,
    ]),
  )
  expect(catalogo(video, archivio).map((f) => f.file)).toEqual(['a.mkv', 'b.mkv'])
})
