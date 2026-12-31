// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import '../../src/renderer/src/i18n'
import CatalogoPage from '../../src/renderer/src/pages/CatalogoPage'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const tipo = (id: number, nome: string, assegnati: number, stato = 'attivo') => ({
  id,
  nome,
  descrizione: null,
  durata_mesi: 12,
  prezzo_default: 50,
  stato,
  assegnati_count: assegnati,
})

const ISCRIZIONI = [tipo(1, 'Iscrizione annuale', 412), tipo(2, 'Iscrizione estiva', 0, 'non_valido')]
const ABBONAMENTI = [
  { ...tipo(3, 'Sala pesi', 0), categoria: 'Sala', colore: '#2563EB' },
  { ...tipo(4, 'Corsi estivi', 2, 'non_valido'), categoria: null, colore: '#0D9488' },
]

describe('Catalogo', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(async () => {
    const elenco = <T extends { stato: string }>(tutti: T[]) =>
      vi.fn(async (anche: boolean) => (anche ? tutti : tutti.filter((x) => x.stato === 'attivo')))
    ;(window as unknown as { api: unknown }).api = {
      catalogo: {
        tipiIscrizione: { list: elenco(ISCRIZIONI), invalida: vi.fn(), delete: vi.fn() },
        tipiAbbonamento: { list: elenco(ABBONAMENTI), invalida: vi.fn(), delete: vi.fn() },
      },
    }
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root.render(React.createElement(CatalogoPage))
    })
  })
  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const tabelle = (): HTMLTableElement[] => Array.from(container.querySelectorAll('table'))
  const riga = (nome: string): HTMLTableRowElement | undefined =>
    Array.from(container.querySelectorAll('tbody tr')).find((tr) => tr.textContent?.includes(nome)) as
      | HTMLTableRowElement
      | undefined
  const voci = (): HTMLButtonElement[] =>
    Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'))

  async function mostraNonValidi(): Promise<void> {
    await act(async () => container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click())
  }

  async function cerca(testo: string): Promise<void> {
    const campo = container.querySelector<HTMLInputElement>('input[type="search"]')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(campo, testo)
      campo.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }

  async function apriMenu(nome: string): Promise<void> {
    await act(async () => riga(nome)!.querySelector('button')!.click())
  }

  it('mostra insieme le due tabelle', () => {
    expect(tabelle()).toHaveLength(2)
    expect(riga('Iscrizione annuale')).toBeDefined()
    expect(riga('Sala pesi')).toBeDefined()
  })

  it('«Mostra anche non validi» agisce su entrambe', async () => {
    expect(riga('Iscrizione estiva')).toBeUndefined()
    expect(riga('Corsi estivi')).toBeUndefined()
    await mostraNonValidi()
    expect(riga('Iscrizione estiva')).toBeDefined()
    expect(riga('Corsi estivi')).toBeDefined()
  })

  it('la ricerca agisce su entrambe', async () => {
    await mostraNonValidi()
    await cerca('esti')
    expect(riga('Iscrizione annuale')).toBeUndefined()
    expect(riga('Sala pesi')).toBeUndefined()
    expect(riga('Iscrizione estiva')).toBeDefined()
    expect(riga('Corsi estivi')).toBeDefined()
  })

  it('nella riga c’è solo il menu «⋯», con Modifica, Invalida ed Elimina', async () => {
    expect(riga('Sala pesi')!.querySelectorAll('button')).toHaveLength(1)
    await apriMenu('Sala pesi')
    expect(voci().map((v) => v.textContent)).toEqual(['Modifica', 'Invalida', 'Elimina'])
    expect(voci()[2].getAttribute('aria-disabled')).toBeNull()
  })

  it('un tipo non valido non propone Invalida', async () => {
    await mostraNonValidi()
    await apriMenu('Iscrizione estiva')
    expect(voci().map((v) => v.textContent)).toEqual(['Modifica', 'Elimina'])
  })

  it('con assegnazioni Elimina è disabilitata e il motivo si legge', async () => {
    await apriMenu('Iscrizione annuale')
    const elimina = voci()[2]
    expect(elimina.getAttribute('aria-disabled')).toBe('true')
    expect(elimina.textContent).toContain('Non eliminabile: 412 assegnazioni')
    await act(async () => elimina.click())
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('le assegnazioni sono allineate a destra', () => {
    const cella = Array.from(riga('Iscrizione annuale')!.querySelectorAll('td')).find((td) => td.textContent === '412')
    expect(cella?.className).toContain('text-right')
  })
})
