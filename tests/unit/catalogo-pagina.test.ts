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
  type Operazioni = { invalida: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> }
  let iscrizioni: Operazioni
  let abbonamenti: Operazioni

  beforeEach(async () => {
    const elenco = <T extends { stato: string }>(tutti: T[]) =>
      vi.fn(async (anche: boolean) => (anche ? tutti : tutti.filter((x) => x.stato === 'attivo')))
    iscrizioni = { invalida: vi.fn().mockResolvedValue(undefined), delete: vi.fn().mockResolvedValue(undefined) }
    abbonamenti = { invalida: vi.fn().mockResolvedValue(undefined), delete: vi.fn().mockResolvedValue(undefined) }
    ;(window as unknown as { api: unknown }).api = {
      catalogo: {
        tipiIscrizione: { list: elenco(ISCRIZIONI), ...iscrizioni },
        tipiAbbonamento: { list: elenco(ABBONAMENTI), ...abbonamenti },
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

  const finestra = (): HTMLElement | null => document.querySelector('[role="dialog"]')

  /** Sceglie la voce dal menu della riga e conferma nella finestra. */
  async function conferma(nome: string, voce: 'Invalida' | 'Elimina'): Promise<void> {
    await apriMenu(nome)
    await act(async () => voci().find((v) => v.textContent === voce)!.click())
    const bottone = Array.from(finestra()!.querySelectorAll('button')).find((b) => b.textContent === voce)!
    await act(async () => bottone.click())
  }

  it('Invalida chiama l’API del proprio catalogo e aggiorna la riga', async () => {
    await mostraNonValidi()
    await conferma('Iscrizione annuale', 'Invalida')
    expect(iscrizioni.invalida).toHaveBeenCalledWith(1)
    expect(abbonamenti.invalida).not.toHaveBeenCalled()
    expect(riga('Iscrizione annuale')!.textContent).toContain('Non valido')
    expect(finestra()).toBeNull()

    await conferma('Sala pesi', 'Invalida')
    expect(abbonamenti.invalida).toHaveBeenCalledWith(3)
    expect(iscrizioni.invalida).toHaveBeenCalledTimes(1)
    expect(riga('Sala pesi')!.textContent).toContain('Non valido')
  })

  it('Elimina chiama l’API del proprio catalogo e toglie la riga', async () => {
    await conferma('Sala pesi', 'Elimina')
    expect(abbonamenti.delete).toHaveBeenCalledWith(3)
    expect(iscrizioni.delete).not.toHaveBeenCalled()
    expect(riga('Sala pesi')).toBeUndefined()

    await mostraNonValidi()
    await conferma('Iscrizione estiva', 'Elimina')
    expect(iscrizioni.delete).toHaveBeenCalledWith(2)
    expect(abbonamenti.delete).toHaveBeenCalledTimes(1)
    expect(riga('Iscrizione estiva')).toBeUndefined()
  })

  it('se l’eliminazione fallisce la finestra mostra l’errore e la riga resta', async () => {
    abbonamenti.delete.mockRejectedValueOnce(new Error('TIPO_ASSEGNATO'))
    await conferma('Sala pesi', 'Elimina')
    expect(finestra()!.querySelector('[role="alert"]')?.textContent).toBe(
      'Impossibile eliminare: tipo già assegnato a dei clienti.',
    )
    expect(riga('Sala pesi')).toBeDefined()
  })

  it('se l’invalidazione fallisce la finestra mostra l’errore e la riga resta attiva', async () => {
    iscrizioni.invalida.mockRejectedValueOnce(new Error('boom'))
    await conferma('Iscrizione annuale', 'Invalida')
    expect(finestra()!.querySelector('[role="alert"]')?.textContent).toBe('Si è verificato un errore. Riprova.')
    expect(riga('Iscrizione annuale')!.textContent).not.toContain('Non valido')
  })
})
