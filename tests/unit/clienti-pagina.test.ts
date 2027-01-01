// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import '../../src/renderer/src/i18n'
import ClientsPage from '../../src/renderer/src/pages/ClientsPage'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// La scheda ha i suoi test: qui conta solo il ritorno all'elenco
vi.mock('../../src/renderer/src/components/clients/ClientDetail', () => ({
  default: ({ onBack }: { onBack: () => void }) =>
    React.createElement('button', { 'data-testid': 'finto-indietro', onClick: onBack }, 'Indietro')
}))

const cliente = (iscrizione_stato: string | null): object => ({
  id: 1,
  nome: 'Mario',
  cognome: 'Greco',
  codice_fiscale: 'GRCMRA80A01H501U',
  stato: 'attivo',
  iscrizione_stato,
  iscrizione_scadenza: iscrizione_stato ? '2099-08-31' : null,
  abbonamenti_attivi: []
})

describe('Clienti: ritorno dalla scheda', () => {
  let container: HTMLDivElement
  let root: Root
  const list = vi.fn()

  beforeEach(async () => {
    list.mockReset().mockResolvedValue([cliente(null)])
    Object.assign(window, {
      api: {
        clienti: { list, count: vi.fn().mockResolvedValue(1) },
        catalogo: { tipiAbbonamento: { list: vi.fn().mockResolvedValue([]) } },
        settings: { get: vi.fn().mockResolvedValue({}) }
      }
    })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () =>
      root.render(
        React.createElement(ClientsPage, {
          initialFilter: { eta: 'maggiorenne' },
          onVediRicevute: () => {}
        })
      )
    )
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it('rilegge l’elenco con gli stessi filtri', async () => {
    expect(container.textContent).toContain('Mai iscritto')
    expect(container.querySelectorAll('tbody td')[4].textContent).toBe('0')
    await act(async () => container.querySelector<HTMLElement>('tbody tr')!.click())

    // Nella scheda è stata assegnata un'iscrizione
    const nomi = ['Sala pesi', 'Corsi', '10 ingressi'].map((nome) => ({ nome, colore: '#2563EB' }))
    list.mockResolvedValue([{ ...cliente('attiva'), abbonamenti_attivi: nomi }])
    await act(async () =>
      container.querySelector<HTMLElement>('[data-testid="finto-indietro"]')!.click()
    )

    expect(container.textContent).not.toContain('Mai iscritto')
    // Solo lo stato e il numero: date e nomi si leggono nella scheda
    const celle = container.querySelectorAll('tbody td')
    expect(celle[2].textContent).toBe('Attiva')
    expect(celle[4].textContent).toBe('3')
    expect(list).toHaveBeenLastCalledWith({ eta: 'maggiorenne' })
  })
})
