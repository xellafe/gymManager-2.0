// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import Tooltip from '../../src/renderer/src/components/ui/Tooltip'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type Props = Omit<React.ComponentProps<typeof Tooltip>, 'children'>

describe('Tooltip', () => {
  let container: HTMLDivElement
  let root: Root
  const onMouseEnter = vi.fn()

  const bottone = (): HTMLButtonElement => container.querySelector('button') as HTMLButtonElement
  const suggerimento = (): HTMLElement | null => document.querySelector('[role="tooltip"]')

  function monta(props: Props): void {
    act(() => {
      root.render(React.createElement(Tooltip, { ...props, children: React.createElement('button', { onMouseEnter }, 'X') }))
    })
  }
  function evento(e: Event, su: EventTarget = bottone()): void {
    act(() => {
      su.dispatchEvent(e)
    })
  }
  const entra = (): void => evento(new MouseEvent('mouseover', { bubbles: true }))
  const esce = (): void => evento(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }))
  const attendi = (ms: number): void => act(() => void vi.advanceTimersByTime(ms))

  beforeEach(() => {
    vi.useFakeTimers()
    onMouseEnter.mockClear()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })
  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.useRealTimers()
  })

  it('compare dopo una breve attesa e sparisce uscendo, senza perdere gli eventi dell’elemento', () => {
    monta({ testo: 'Modifica' })
    entra()
    expect(suggerimento()).toBeNull()
    attendi(400)
    expect(suggerimento()?.textContent).toBe('Modifica')
    expect(onMouseEnter).toHaveBeenCalledOnce()
    esce()
    expect(suggerimento()).toBeNull()
  })

  it('non compare se il mouse passa soltanto, né senza testo', () => {
    monta({ testo: 'Modifica' })
    entra()
    attendi(200)
    esce()
    attendi(1000)
    expect(suggerimento()).toBeNull()
    monta({})
    entra()
    attendi(1000)
    expect(suggerimento()).toBeNull()
  })

  it('si chiude con Esc, con il clic e allo scorrimento', () => {
    monta({ testo: 'Modifica' })
    const chiusure = [
      () => evento(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
      () => evento(new MouseEvent('mousedown', { bubbles: true })),
      () => evento(new Event('scroll'), window),
    ]
    for (const chiudi of chiusure) {
      entra()
      attendi(400)
      expect(suggerimento()).not.toBeNull()
      chiudi()
      expect(suggerimento()).toBeNull()
      esce()
    }
  })

  it('compare subito da tastiera e, se descrive, è collegato all’elemento', () => {
    monta({ testo: 'Assegnato a 3 clienti', descrive: true })
    vi.spyOn(bottone(), 'matches').mockReturnValue(true)
    act(() => bottone().focus())
    attendi(0)
    expect(bottone().getAttribute('aria-describedby')).toBe(suggerimento()?.id)
    act(() => bottone().blur())
    expect(suggerimento()).toBeNull()
    expect(bottone().hasAttribute('aria-describedby')).toBe(false)
  })

  it('con soloSeTagliato compare solo quando il testo non ci sta', () => {
    monta({ testo: 'Mensile, Corsi, Sauna', soloSeTagliato: true })
    entra()
    attendi(400)
    expect(suggerimento()).toBeNull()
    esce()
    Object.defineProperty(bottone(), 'scrollHeight', { value: 60, configurable: true })
    entra()
    attendi(400)
    expect(suggerimento()).not.toBeNull()
  })
})
