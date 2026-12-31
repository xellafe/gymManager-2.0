// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import MenuAzioni, { type VoceMenu } from '../../src/renderer/src/components/ui/MenuAzioni'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const MOTIVO = 'Non eliminabile: 412 assegnazioni'

describe('MenuAzioni', () => {
  let container: HTMLDivElement
  let root: Root
  const elimina = vi.fn()

  const trigger = (): HTMLButtonElement => container.querySelector('button') as HTMLButtonElement
  const voci = (): HTMLButtonElement[] => Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'))

  function apri(elenco: VoceMenu[]): void {
    act(() => {
      root.render(React.createElement(MenuAzioni, { voci: elenco, etichetta: 'Azioni' }))
    })
    act(() => trigger().click())
  }

  beforeEach(() => {
    elimina.mockClear()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })
  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it('spiega perché una voce è disabilitata, con testo visibile e collegato', () => {
    apri([
      { label: 'Modifica', onClick: () => {} },
      { label: 'Elimina', onClick: elimina, disabled: true, motivo: MOTIVO },
    ])
    const voce = voci()[1]
    expect(voce.textContent).toContain(MOTIVO)
    const descrizione = document.getElementById(voce.getAttribute('aria-describedby') as string)
    expect(descrizione?.textContent).toBe(MOTIVO)
    const nome = document.getElementById(voce.getAttribute('aria-labelledby') as string)
    expect(nome?.textContent).toBe('Elimina')
    act(() => voce.click())
    expect(elimina).not.toHaveBeenCalled()
  })

  it('già alla prima apertura il focus va sulla prima voce, per usare subito le frecce', () => {
    apri([{ label: 'Modifica', onClick: () => {} }])
    expect(document.activeElement).toBe(voci()[0])
  })

  it('il motivo compare solo se la voce è disabilitata', () => {
    apri([{ label: 'Elimina', onClick: elimina, motivo: MOTIVO }])
    expect(voci()[0].textContent).toBe('Elimina')
    expect(voci()[0].hasAttribute('aria-describedby')).toBe(false)
  })

  it('con sole voci spiegate il menu si apre comunque e si chiude con Esc tornando al pulsante', () => {
    apri([{ label: 'Elimina', onClick: elimina, disabled: true, motivo: MOTIVO }])
    const menu = document.querySelector('[role="menu"]') as HTMLElement
    expect(document.activeElement).toBe(menu)
    act(() => {
      menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(document.querySelector('[role="menu"]')).toBeNull()
    expect(document.activeElement).toBe(trigger())
  })
})
