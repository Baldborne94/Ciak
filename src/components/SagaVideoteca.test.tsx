import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SagaVideoteca from './SagaVideoteca'

function saga(props: Partial<Parameters<typeof SagaVideoteca>[0]> = {}) {
  return render(
    <SagaVideoteca nome="Alien" poster="/alien.jpg" quanti={3} visti={1} anni="1979–1992" {...props}>
      <li>Alien</li>
      <li>Aliens</li>
      <li>Alien³</li>
    </SagaVideoteca>,
  )
}

describe('SagaVideoteca', () => {
  it('chiusa dice cosa contiene, senza mostrare i film', () => {
    saga()
    const riga = screen.getByRole('button', { name: /Alien/ })
    expect(riga).toHaveAttribute('aria-expanded', 'false')
    expect(riga).toHaveTextContent('Saga · 3 film · 1979–1992 · 1 visti')
    expect(screen.queryByRole('list', { name: 'Film di Alien' })).not.toBeInTheDocument()
  })

  it('si apre e si richiude', async () => {
    saga()
    const riga = screen.getByRole('button', { name: /Alien/ })
    await userEvent.click(riga)
    expect(screen.getByRole('list', { name: 'Film di Alien' }).querySelectorAll('li')).toHaveLength(3)
    await userEvent.click(riga)
    expect(screen.queryByRole('list', { name: 'Film di Alien' })).not.toBeInTheDocument()
  })

  it('cercando resta aperta: il film trovato si vede subito', () => {
    saga({ apertaSempre: true })
    expect(screen.getByRole('list', { name: 'Film di Alien' })).toBeInTheDocument()
  })

  it('tutti visti lo dice così', () => {
    saga({ visti: 3 })
    expect(screen.getByRole('button', { name: /Alien/ })).toHaveTextContent('tutti visti')
  })

  it('un film in più parti non è una saga: dice che è un film, e quante parti ha', async () => {
    saga({ nome: 'Memories', parti: true, visti: 1, anni: '1995' })
    const riga = screen.getByRole('button', { name: /Memories/ })
    expect(riga).toHaveTextContent('Film in 3 parti · 1995 · 1 viste')
    expect(riga).not.toHaveTextContent('Saga')
    await userEvent.click(riga)
    expect(screen.getByRole('list', { name: 'Parti di Memories' })).toBeInTheDocument()
  })

  it('aperta si può cancellare tutta dal disco', async () => {
    const onCancella = vi.fn()
    saga({ onCancella })
    expect(screen.queryByRole('button', { name: /Cancella la saga/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Alien/ }))
    await userEvent.click(screen.getByRole('button', { name: '🗑 Cancella la saga dal disco' }))
    expect(onCancella).toHaveBeenCalledTimes(1)
  })

  it('aperta, i comandi stanno in cima, prima dei film', async () => {
    // Con 133 film Disney, in fondo non li trovava nessuno.
    saga({ azioni: <button type="button">✎ Modifica la saga</button>, onCancella: vi.fn() })
    await userEvent.click(screen.getByRole('button', { name: /Alien/ }))
    const comandi = screen.getByRole('toolbar', { name: 'Comandi di Alien' })
    expect(comandi).toContainElement(screen.getByRole('button', { name: '✎ Modifica la saga' }))
    const film = screen.getByRole('list', { name: 'Film di Alien' })
    // Nel documento la barra viene prima dell'elenco.
    expect(comandi.compareDocumentPosition(film) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('senza comandi non c è una barra vuota', async () => {
    saga()
    await userEvent.click(screen.getByRole('button', { name: /Alien/ }))
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
  })

  it('aperta, «▶ Guarda di fila» fa partire la maratona; senza, il pulsante non c’è', async () => {
    const onMaratona = vi.fn()
    const { unmount } = saga({ onMaratona })
    await userEvent.click(screen.getByRole('button', { name: /Alien/ }))
    await userEvent.click(within(screen.getByRole('toolbar', { name: 'Comandi di Alien' })).getByRole('button', { name: '▶ Guarda di fila' }))
    expect(onMaratona).toHaveBeenCalledTimes(1)
    unmount()
    saga({ apertaSempre: true })
    expect(screen.queryByRole('button', { name: '▶ Guarda di fila' })).not.toBeInTheDocument()
  })

  it('se dei suoi film sono da sistemare lo dice già da chiusa, e aperta indica quali', async () => {
    saga({ daSistemare: 2 })
    const riga = screen.getByRole('button', { name: /Alien/ })
    expect(riga).toHaveTextContent('⚠ 2 film da sistemare: aprila per vedere quali')
    await userEvent.click(riga)
    expect(riga).toHaveTextContent('sono quelli col ⚠ qui sotto')
  })
})
