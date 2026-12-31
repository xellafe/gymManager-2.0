// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import Tendina, { type OpzioneTendina } from '../../src/renderer/src/components/ui/Tendina'
import PallinoColore, { coloreValido } from '../../src/renderer/src/components/ui/PallinoColore'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/**
 * Richieste del cliente: le voci dei menu a tendina erano «strette e appiccicate» (l'elenco nativo
 * di Electron ignora le spaziature) e il colore dei tipi di abbonamento non si vedeva da nessuna parte.
 */
const OPZIONI: OpzioneTendina[] = [
  { value: '', label: 'Seleziona…' },
  { value: '1', label: 'Mensile', colore: '#EF4444' },
  { value: '2', label: 'Trimestrale', colore: '#10B981' },
  { value: '3', label: 'Annuale' },
]

describe('Tendina', () => {
  let container: HTMLDivElement
  let root: Root
  let onChange: ReturnType<typeof vi.fn>

  function monta(value = '1', extra: Partial<React.ComponentProps<typeof Tendina>> = {}): void {
    onChange = vi.fn()
    act(() => {
      root.render(
        React.createElement(Tendina, { id: 'campo', value, onChange, opzioni: OPZIONI, 'data-testid': 'tendina', ...extra }),
      )
    })
  }

  const campo = (): HTMLButtonElement => container.querySelector('#campo') as HTMLButtonElement
  const voci = (): HTMLLIElement[] => Array.from(document.querySelectorAll<HTMLLIElement>('[role="option"]'))
  const lista = (): HTMLElement | null => document.querySelector('[role="listbox"]')

  function tasto(key: string): KeyboardEvent {
    const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    act(() => {
      campo().dispatchEvent(e)
    })
    return e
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

  it('mostra la voce scelta con il suo pallino colorato, e il nome resta visibile', () => {
    monta('2')
    const visibile = campo().querySelector('span.grid > span:not(.invisible)') as HTMLElement
    expect(visibile.textContent).toBe('Trimestrale')
    expect(visibile.querySelector('[data-pallino-colore]')?.getAttribute('data-pallino-colore')).toBe('#10B981')
    expect(campo().getAttribute('role')).toBe('combobox')
    expect(campo().getAttribute('aria-expanded')).toBe('false')
  })

  it('al clic apre un elenco con voci alte almeno 40px e pallini colorati accanto ai nomi', () => {
    monta()
    act(() => campo().click())
    expect(campo().getAttribute('aria-expanded')).toBe('true')
    expect(voci().map((v) => v.textContent)).toEqual(['Seleziona…', 'Mensile', 'Trimestrale', 'Annuale'])
    expect(voci().every((v) => v.className.includes('min-h-10'))).toBe(true)
    expect(voci()[1].getAttribute('aria-selected')).toBe('true')
    expect(voci()[1].querySelector('[data-pallino-colore]')).not.toBeNull()
    // Nessun colore impostato: nessun pallino, solo il nome
    expect(voci()[3].querySelector('[data-pallino-colore]')).toBeNull()
  })

  it('sceglie una voce con il mouse e chiude l\'elenco', () => {
    monta()
    act(() => campo().click())
    act(() => voci()[2].click())
    expect(onChange).toHaveBeenCalledWith('2')
    expect(lista()).toBeNull()
  })

  it('da tastiera: freccia giù apre, frecce scorrono, Invio sceglie', () => {
    monta('1')
    tasto('ArrowDown')
    expect(lista()).not.toBeNull()
    expect(campo().getAttribute('aria-activedescendant')).toBe(voci()[1].id)
    tasto('ArrowDown')
    expect(campo().getAttribute('aria-activedescendant')).toBe(voci()[2].id)
    tasto('Enter')
    expect(onChange).toHaveBeenCalledWith('2')
    expect(lista()).toBeNull()
  })

  it('Esc chiude senza cambiare e non arriva alla finestra modale', () => {
    monta('1')
    const suDocumento = vi.fn()
    document.addEventListener('keydown', suDocumento)
    tasto('ArrowDown')
    tasto('ArrowDown')
    tasto('Escape')
    document.removeEventListener('keydown', suDocumento)
    expect(lista()).toBeNull()
    expect(onChange).not.toHaveBeenCalled()
    expect(suDocumento.mock.calls.filter(([e]) => (e as KeyboardEvent).key === 'Escape')).toHaveLength(0)
  })

  it('digitando l\'iniziale a tendina chiusa cambia la scelta, come la select nativa', () => {
    monta('1')
    tasto('a')
    expect(onChange).toHaveBeenCalledWith('3')
  })

  it('il clic fuori chiude l\'elenco senza raggiungere ciò che sta sotto', () => {
    monta()
    const sotto = document.createElement('div')
    const clic = vi.fn()
    sotto.addEventListener('click', clic)
    document.body.appendChild(sotto)
    act(() => campo().click())
    act(() => {
      sotto.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      sotto.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
      sotto.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(lista()).toBeNull()
    expect(clic).not.toHaveBeenCalled()
    sotto.remove()
  })

  it('con etichettaInterna mostra «Etichetta: valore», solo la scelta, e l’etichetta è nel nome accessibile', () => {
    monta('2', { etichettaInterna: 'Tipo' })
    expect(campo().textContent).toBe('Tipo: Trimestrale')
    const nome = document.getElementById(campo().getAttribute('aria-labelledby') as string)
    expect(nome?.textContent).toBe('Tipo')
    expect(campo().classList).not.toContain('w-full')
  })

  it('disabilitata non si apre', () => {
    monta('1', { disabled: true })
    act(() => campo().click())
    tasto('ArrowDown')
    expect(lista()).toBeNull()
  })
})

describe('PallinoColore', () => {
  it('accetta solo colori esadecimali', () => {
    expect(coloreValido('#3B82F6')).toBe(true)
    expect(coloreValido('#fff')).toBe(true)
    expect(coloreValido('')).toBe(false)
    expect(coloreValido(null)).toBe(false)
    expect(coloreValido('red; background: url(x)')).toBe(false)
  })

  it('è decorativo: nascosto alle tecnologie assistive, il nome resta nel testo accanto', () => {
    const container = document.createElement('div')
    const root = createRoot(container)
    act(() => root.render(React.createElement(PallinoColore, { colore: '#EF4444' })))
    const pallino = container.querySelector('span') as HTMLSpanElement
    expect(pallino.getAttribute('aria-hidden')).toBe('true')
    expect(pallino.style.backgroundColor).toBe('rgb(239, 68, 68)')
    act(() => root.unmount())
  })
})
