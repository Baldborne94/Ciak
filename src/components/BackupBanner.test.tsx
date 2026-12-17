import { afterEach, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { useAuth } from '../lib/auth'
import BackupBanner from './BackupBanner'

vi.mock('../lib/configurazione', () => ({ configurazione: { monitoraBackup: true } }))
vi.mock('../lib/auth', () => ({ useAuth: vi.fn() }))
afterEach(() => vi.unstubAllGlobals())

it('riserva l’avviso a chi ha fatto accesso e lo toglie al ritorno di una copia valida', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ stato: 'vecchio' }))
    .mockResolvedValueOnce(Response.json({ stato: 'ok' }))
  vi.stubGlobal('fetch', fetcher)
  vi.mocked(useAuth).mockReturnValue({ session: null } as ReturnType<typeof useAuth>)
  const { rerender } = render(<BackupBanner />)
  expect(fetcher).not.toHaveBeenCalled()
  vi.mocked(useAuth).mockReturnValue({ session: { access_token: 'abc' } } as ReturnType<typeof useAuth>)
  rerender(<BackupBanner />)
  expect(await screen.findByRole('status')).toHaveTextContent('oltre 24 ore')
  expect(fetcher).toHaveBeenCalledWith('/api/stato-backup', expect.objectContaining({ headers: { Authorization: 'Bearer abc' } }))
  fireEvent(window, new Event('online'))
  await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
})
