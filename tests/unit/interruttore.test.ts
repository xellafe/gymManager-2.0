// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import Interruttore from '../../src/renderer/src/components/ui/Interruttore'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type Stato = 'tutte' | 'emesse' | 'annullate'

describe('Interruttore', () => {
  let container: HTMLDivElement
  let root: Root
  const onChange = vi.fn()
  const pulsanti = (): HTMLButtonElement[] => Array.from(container.querySelectorAll('button'))

  beforeEach(() => {
    onChange.mockClear()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(
        React.createElement(Interruttore<Stato>, {
          valore: 'emesse',
          opzioni: [
            { value: 'tutte', label: 'Tutte' },
            { value: 'emesse', label: 'Emesse' },
            { value: 'annullate', label: 'Annullate' },
          ],
          onChange,
          etichetta: 'Stato',
        }),
      )
    })
  })
  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it('è un gruppo con nome, con premuta la sola scelta corrente', () => {
    const gruppo = container.querySelector('[role="group"]') as HTMLElement
    expect(gruppo.getAttribute('aria-label')).toBe('Stato')
    expect(pulsanti().map((p) => p.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false'])
    expect(pulsanti().every((p) => p.type === 'button')).toBe(true)
  })

  it('al clic comunica il valore scelto', () => {
    act(() => pulsanti()[2].click())
    expect(onChange).toHaveBeenCalledWith('annullate')
  })
})
