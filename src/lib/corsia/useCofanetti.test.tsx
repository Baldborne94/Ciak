import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { cacheSaghe } from '../searchTitleCache'
import { pianta } from '../negozio97/pianta'
import { useCofanetti } from './useCofanetti'

const film = [{ id: 'a', titolo: 'Alien', file: 'Alien.mkv', poster: null, chiave: 'movie-348' }]
afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

it.each([true, false])('dispone i film anche senza schede, saga in cache %s', async (giaLetta) => {
  if (giaLetta) cacheSaghe.scrivi(new Map([['movie-348', null]]))
  const richiesta = vi.fn(async () => new Response(JSON.stringify({ id: 348, genres: [{ id: 878 }] })))
  vi.stubGlobal('fetch', richiesta)
  const { result, unmount } = renderHook(() => useCofanetti(film, undefined, true))
  const reparto = () => pianta(result.current, () => false, new Map())[0].nome
  await waitFor(() => expect(reparto()).toBe('Fantascienza'))
  unmount()
  const seconda = renderHook(() => useCofanetti(film, undefined, true))
  expect(seconda.result.current[0].generi).toEqual([878])
  expect(richiesta).toHaveBeenCalledTimes(1)
})
it('la corsia originale non chiede generi mancanti', () => {
  cacheSaghe.scrivi(new Map([['movie-348', null]]))
  const richiesta = vi.fn()
  vi.stubGlobal('fetch', richiesta)
  renderHook(() => useCofanetti(film))
  expect(richiesta).not.toHaveBeenCalled()
})
