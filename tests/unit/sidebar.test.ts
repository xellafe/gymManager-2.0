// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import '../../src/renderer/src/i18n'
import Sidebar from '../../src/renderer/src/components/Sidebar'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type Id = 'dashboard' | 'clients' | 'settings'

describe('Sidebar', () => {
  let container: HTMLDivElement
  let root: Root
  const onSeleziona = vi.fn()

  function monta(): void {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(
        React.createElement(Sidebar<Id>, {
          voci: [
            { id: 'dashboard', icon: null, label: 'Dashboard', testId: 'nav-dashboard' },
            { id: 'clients', icon: null, label: 'Clienti', testId: 'nav-clienti' },
          ],
          vociInFondo: [{ id: 'settings', icon: null, label: 'Impostazioni', testId: 'nav-impostazioni' }],
          attiva: 'dashboard',
          onSeleziona,
        }),
      )
    })
  }

  function smonta(): void {
    act(() => root.unmount())
    container.remove()
  }

  const el = (id: string): HTMLElement => container.querySelector(`[data-testid="${id}"]`) as HTMLElement
  const clic = (id: string): void => act(() => el(id).click())

  beforeEach(() => {
    localStorage.clear()
    onSeleziona.mockClear()
    monta()
  })
  afterEach(smonta)

  it('tiene Impostazioni per ultima, ancorata in fondo', () => {
    const pulsanti = Array.from(el('shell-nav').querySelectorAll('button'))
    expect(pulsanti.at(-1)).toBe(el('nav-impostazioni'))
    expect(el('nav-impostazioni').parentElement?.className).toContain('mt-auto')
  })

  it('da compressa nasconde i nomi alla vista ma non a screen reader e suggerimento', () => {
    const nome = (): HTMLElement => el('nav-clienti').lastElementChild as HTMLElement
    expect(nome().className).not.toContain('sr-only')
    clic('sidebar-comprimi')
    expect(nome().className).toContain('sr-only')
    expect(el('nav-clienti').title).toBe('Clienti')
    expect(el('sidebar-comprimi').getAttribute('aria-expanded')).toBe('false')
    clic('nav-clienti')
    expect(onSeleziona).toHaveBeenCalledWith('clients')
  })

  it('ricorda la scelta alla riapertura, in entrambi i versi', () => {
    clic('sidebar-comprimi')
    smonta()
    monta()
    expect(el('sidebar-comprimi').getAttribute('aria-expanded')).toBe('false')
    clic('sidebar-comprimi')
    smonta()
    monta()
    expect(el('sidebar-comprimi').getAttribute('aria-expanded')).toBe('true')
  })
})
