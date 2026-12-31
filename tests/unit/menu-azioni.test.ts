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

  /** Testo degli elementi indicati da un attributo aria: ogni id della lista deve esistere. */
  function riferito(voce: HTMLElement, attributo: string): string {
    const ids = (voce.getAttribute(attributo) ?? '').split(' ')
    return ids
      .map((id) => {
        const elemento = document.getElementById(id)
        expect(elemento, `${attributo}: «${id}» non esiste`).not.toBeNull()
        return elemento?.textContent
      })
      .join(' ')
  }

  const tasto = (key: string): void => {
    act(() => {
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    })
  }

  it('spiega perché una voce è disabilitata, con testo visibile e collegato', () => {
    apri([
      { label: 'Modifica', onClick: () => {} },
      { label: 'Segna come pagato', onClick: elimina, disabled: true, motivo: MOTIVO },
    ])
    const voce = voci()[1]
    expect(voce.textContent).toContain(MOTIVO)
    expect(riferito(voce, 'aria-labelledby')).toBe('Segna come pagato')
    expect(riferito(voce, 'aria-describedby')).toBe(MOTIVO)
  })

  it('la voce spiegata si raggiunge con le frecce, ma attivarla non fa nulla e il menu resta aperto', () => {
    apri([
      { label: 'Modifica', onClick: () => {} },
      { label: 'Segna come pagato', onClick: elimina, disabled: true, motivo: MOTIVO },
    ])
    tasto('ArrowDown')
    const voce = voci()[1]
    expect(document.activeElement).toBe(voce)
    expect(voce.getAttribute('aria-disabled')).toBe('true')
    // Senza disabled nativo, Invio e Spazio su un pulsante arrivano come clic
    expect(voce.disabled).toBe(false)
    act(() => voce.click())
    expect(elimina).not.toHaveBeenCalled()
    expect(document.querySelector('[role="menu"]')).not.toBeNull()
    expect(document.activeElement).toBe(voce)
  })

  it('la voce disabilitata senza motivo resta saltata dalle frecce', () => {
    apri([
      { label: 'Modifica', onClick: () => {} },
      { label: 'Invalida', onClick: elimina, disabled: true },
      { label: 'Elimina', onClick: elimina },
    ])
    expect(voci()[1].disabled).toBe(true)
    expect(voci()[1].hasAttribute('aria-disabled')).toBe(false)
    tasto('ArrowDown')
    expect(document.activeElement).toBe(voci()[2])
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
    expect(document.activeElement).toBe(voci()[0])
    tasto('Escape')
    expect(document.querySelector('[role="menu"]')).toBeNull()
    expect(document.activeElement).toBe(trigger())
  })
})
