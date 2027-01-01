// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import '../../src/renderer/src/i18n'
import type { ClienteRow } from '../../src/types/shared'
import ReceiptsPage from '../../src/renderer/src/pages/ReceiptsPage'
import { calcolaPeriodo } from '../../src/renderer/src/components/dashboard/PeriodSelector'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const ANNO = new Date().getFullYear()

const ricevuta = (numero: number, cognome: string, totale: number, stato: 'emessa' | 'annullata' = 'emessa') => ({
  id: numero,
  numero,
  anno: ANNO,
  data_emissione: `${ANNO}-03-10`,
  cliente_id: numero,
  intestatario_nome: 'Mario',
  intestatario_cognome: cognome,
  totale,
  metodo_pagamento: 'contanti',
  stato,
  data_annullamento: stato === 'annullata' ? `${ANNO}-03-12 18:04:11` : null,
})

const RICEVUTE = [ricevuta(3, 'Rossi', 100000), ricevuta(2, 'Verdi', 60, 'annullata'), ricevuta(1, 'Greco', 50)]

describe('Ricevute', () => {
  let container: HTMLDivElement
  let root: Root
  let incassi: ReturnType<typeof vi.fn>
  let apri: ReturnType<typeof vi.fn>

  async function monta(senzaRicevuta = 3): Promise<void> {
    incassi = vi.fn().mockResolvedValue({
      senza_ricevuta_voci: senzaRicevuta,
      senza_ricevuta_totale: senzaRicevuta * 50,
    })
    apri = vi.fn()
    ;(window as unknown as { api: unknown }).api = {
      ricevute: { anni: vi.fn().mockResolvedValue([ANNO]), list: vi.fn().mockResolvedValue(RICEVUTE), annulla: vi.fn() },
      clienti: { list: vi.fn().mockResolvedValue([{ id: 1, nome: 'Mario', cognome: 'Greco', codice_fiscale: 'X' }]) },
      dashboard: {
        incassi,
        pagatiSenzaRicevuta: vi.fn().mockResolvedValue([
          { tipo: 'abbonamento', voce_id: 1, cliente_id: 7, nome: 'Anna', cognome: 'Neri', nome_tipo: 'Sala', data_inizio: `${ANNO}-03-01`, data_scadenza: `${ANNO}-03-31`, data_pagamento: `${ANNO}-03-02`, prezzo: 50 },
        ]),
      },
    }
    await act(async () => {
      root.render(React.createElement(ReceiptsPage, { onApriCliente: apri }))
    })
  }

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })
  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const righe = (): string[] =>
    Array.from(container.querySelectorAll('[data-testid="elenco-ricevute"] tbody tr')).map(
      (tr) => tr.querySelector('td')?.textContent ?? '',
    )
  const riepilogo = (): string =>
    (container.querySelector('[data-testid="riepilogo-ricevute"]')?.textContent ?? '').replace(/\s/g, ' ')
  const pulsante = (testo: string): HTMLButtonElement | undefined =>
    Array.from(document.querySelectorAll('button')).find((b) => b.textContent === testo)
  const clic = async (el: HTMLElement | undefined): Promise<void> => {
    expect(el).toBeDefined()
    await act(async () => el!.click())
  }

  async function scrivi(selettore: string, testo: string): Promise<void> {
    const campo = container.querySelector<HTMLInputElement>(selettore)!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(campo, testo)
      campo.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }

  it('il selettore Tutte/Emesse/Annullate filtra l’elenco', async () => {
    await monta()
    expect(righe()).toEqual([`${ANNO}-3`, `${ANNO}-2`, `${ANNO}-1`])
    await clic(pulsante('Annullate'))
    expect(righe()).toEqual([`${ANNO}-2`])
    await clic(pulsante('Emesse'))
    expect(righe()).toEqual([`${ANNO}-3`, `${ANNO}-1`])
    await clic(pulsante('Tutte'))
    expect(righe()).toHaveLength(3)
  })

  it('il riepilogo conta le emesse dell’anno e non cambia con ricerca, cliente e stato', async () => {
    await monta()
    const atteso = riepilogo()
    expect(atteso).toContain(`Totale delle emesse nel ${ANNO}100.050,00 €`)
    expect(atteso).toContain('escluse quelle annullate')
    // Ultimo valore a destra, senza il conto delle annullate
    expect(atteso).toMatch(/Vedi quali *Ricevute emesse2$/)

    await clic(pulsante('Annullate'))
    expect(riepilogo()).toBe(atteso)
    await scrivi('input[type="search"]', 'greco')
    expect(riepilogo()).toBe(atteso)

    await scrivi('#ricevute-filtro-cliente', 'gre')
    await act(async () => {
      container.querySelector('[role="option"]')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    })
    expect(riepilogo()).toBe(atteso)
  })

  it('l’annullata conserva la data di annullamento', async () => {
    await monta()
    expect(container.textContent).toContain(`Annullatail 12/03/${ANNO}`)
  })

  it('«Senza ricevuta questo mese» usa il mese corrente e apre l’elenco', async () => {
    await monta()
    const { dal, al } = calcolaPeriodo('mese_corrente')
    expect(incassi).toHaveBeenCalledWith({ periodo: { dal, al } })
    expect(riepilogo()).toContain('150,00 €3 pagamenti · Vedi quali')

    await clic(pulsante('Vedi quali'))
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Neri Anna')
    await clic(document.querySelector<HTMLButtonElement>('[aria-label="Apri scheda: Neri Anna"]')!)
    expect(apri).toHaveBeenCalledWith(7)
  })

  it('arrivando da una scheda cliente: filtro sul cliente e tutti gli anni, riepilogo sull’anno', async () => {
    await monta()
    act(() => root.unmount())
    root = createRoot(container)
    const list = window.api.ricevute.list as unknown as ReturnType<typeof vi.fn>
    list.mockClear()
    const cliente = { id: 1, nome: 'Mario', cognome: 'Greco' } as ClienteRow
    await act(async () => {
      root.render(React.createElement(ReceiptsPage, { initialCliente: cliente }))
    })
    expect(list).toHaveBeenLastCalledWith({ anno: undefined })
    expect(righe()).toEqual([`${ANNO}-1`])
    expect(riepilogo()).toContain(`Totale delle emesse nel ${ANNO}`)
    expect(container.textContent).toContain('Greco Mario')
  })

  it('mentre il PDF si genera il pulsante «⋯» resta al suo posto, occupato, e non apre il menu', async () => {
    await monta()
    let fallisci: (e: Error) => void = () => {}
    const genera = vi.fn(() => new Promise<string>((_, reject) => (fallisci = reject)))
    Object.assign((window as unknown as { api: object }).api, { pdf: { genera } })
    const menu = container.querySelector<HTMLButtonElement>('[data-testid="btn-azioni-ricevuta-elenco"]')!
    await clic(menu)
    await clic(document.querySelector<HTMLButtonElement>('[role="menuitem"]')!)
    expect(genera).toHaveBeenCalledTimes(1)
    // Stesso elemento: la riga non cambia altezza e il focus non si perde
    expect(menu.isConnected).toBe(true)
    expect(document.activeElement).toBe(menu)
    expect(menu.getAttribute('aria-busy')).toBe('true')
    expect(menu.querySelector('[role="status"]')).not.toBeNull()
    await clic(menu)
    expect(document.querySelector('[role="menu"]')).toBeNull()
    await act(async () => fallisci(new Error('x')))
    expect(menu.querySelector('[role="status"]')).toBeNull()
    await clic(menu)
    expect(document.querySelector('[role="menu"]')).not.toBeNull()
  })

  it('senza pagamenti scoperti: 0,00 € e nessun collegamento', async () => {
    await monta(0)
    expect(riepilogo()).toContain('0,00 €0 pagamenti')
    expect(pulsante('Vedi quali')).toBeUndefined()
  })
})
