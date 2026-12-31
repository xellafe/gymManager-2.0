// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import '../../src/renderer/src/i18n'
import ShellPage from '../../src/renderer/src/pages/Shell'
import type { ClienteRow } from '../../src/types/shared'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const cliente = { id: 1, nome: 'Mario', cognome: 'Greco' } as ClienteRow

// La scheda del cliente ha già i suoi test: qui conta solo il passaggio tra le pagine
vi.mock('../../src/renderer/src/pages/DashboardPage', () => ({ default: () => null }))
vi.mock('../../src/renderer/src/pages/ClientsPage', () => ({
  default: ({ onVediRicevute }: { onVediRicevute: (c: ClienteRow) => void }) =>
    React.createElement(
      'button',
      { 'data-testid': 'finta-vedi-tutte', onClick: () => onVediRicevute(cliente) },
      'Vedi tutte'
    )
}))

const ANNO = new Date().getFullYear()
const ricevuta = (numero: number, cliente_id: number, cognome: string): object => ({
  id: numero,
  numero,
  anno: ANNO,
  data_emissione: `${ANNO}-03-10`,
  cliente_id,
  intestatario_nome: 'Mario',
  intestatario_cognome: cognome,
  totale: 50,
  metodo_pagamento: 'contanti',
  stato: 'emessa',
  data_annullamento: null
})

describe('Shell: «Vedi tutte» e la voce Ricevute', () => {
  let container: HTMLDivElement
  let root: Root

  const clic = async (testId: string): Promise<void> => {
    const el = document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)
    expect(el, testId).toBeTruthy()
    await act(async () => el!.click())
  }
  const numeri = (): string[] =>
    Array.from(container.querySelectorAll('tbody tr')).map(
      (r) => r.querySelector('td')?.textContent ?? ''
    )

  beforeEach(async () => {
    const risposte: Record<string, unknown> = {
      'ricevute.anni': [ANNO],
      'ricevute.list': [ricevuta(2, 9, 'Verdi'), ricevuta(1, 1, 'Greco')],
      'changelog.getPending': [],
      'sicurezza.stato': { recuperoAttivo: true },
      'settings.get': {},
      'clienti.list': [],
      'dashboard.incassi': { senza_ricevuta_voci: 0, senza_ricevuta_totale: 0 }
    }
    const finta = (percorso: string): unknown =>
      new Proxy(function () {}, {
        get: (_, k) => finta(percorso ? `${percorso}.${String(k)}` : String(k)),
        apply: () =>
          /(^|\.)on$/.test(percorso) ? () => {} : Promise.resolve(risposte[percorso] ?? [])
      })
    ;(window as unknown as { api: unknown }).api = finta('')
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => root.render(React.createElement(ShellPage)))
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it('da una scheda apre le ricevute di quel cliente, dalla barra laterale tutte', async () => {
    await clic('nav-clienti')
    await clic('finta-vedi-tutte')
    expect(numeri()).toEqual([`${ANNO}-1`])

    await clic('nav-clienti')
    await clic('nav-receipts')
    expect(numeri()).toEqual([`${ANNO}-2`, `${ANNO}-1`])
  })

  it('con la pagina aperta su un cliente, la voce Ricevute toglie il filtro', async () => {
    await clic('nav-clienti')
    await clic('finta-vedi-tutte')
    await clic('nav-receipts')
    expect(numeri()).toEqual([`${ANNO}-2`, `${ANNO}-1`])
  })
})
