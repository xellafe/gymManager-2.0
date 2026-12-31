// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'fs'
import { join, resolve } from 'path'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import Icona from '../../src/renderer/src/components/ui/Icona'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('Icona', () => {
  let container: HTMLDivElement
  let root: Root

  function monta(props: React.ComponentProps<typeof Icona>): SVGSVGElement {
    act(() => root.render(React.createElement(Icona, props)))
    return container.querySelector('svg') as SVGSVGElement
  }

  beforeEach(() => {
    container = document.createElement('div')
    root = createRoot(container)
  })
  afterEach(() => act(() => root.unmount()))

  it.each([
    [undefined, '20', '1.2'],
    [16, '16', '1.5'],
    [24, '24', '1'],
    [32, '32', '0.75'],
  ] as const)('a misura %s ha il tratto reale di 1 px', (misura, lato, tratto) => {
    const svg = monta({ nome: 'home', misura })
    expect(svg.getAttribute('width')).toBe(lato)
    expect(svg.getAttribute('height')).toBe(lato)
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(svg.getAttribute('stroke-width')).toBe(tratto)
  })

  it('è decorativa, non si restringe e tiene le classi passate', () => {
    const svg = monta({ nome: 'x', className: 'text-red-500' })
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('stroke')).toBe('currentColor')
    expect(svg.classList.contains('shrink-0')).toBe(true)
    expect(svg.classList.contains('text-red-500')).toBe(true)
    expect(svg.querySelector('path')).not.toBeNull()
  })

  it('ha i tre punti pieni e le altre icone solo a tratto', () => {
    const pieni = (): number => container.querySelectorAll('path[fill="currentColor"]').length
    monta({ nome: 'dots' })
    expect(pieni()).toBe(3)
    monta({ nome: 'users' })
    expect(pieni()).toBe(0)
  })

  it('è l’unico posto del renderer che disegna un <svg>', () => {
    const base = resolve(__dirname, '../../src/renderer/src')
    const conSvg = readdirSync(base, { recursive: true, encoding: 'utf-8' })
      .filter((f) => f.endsWith('.tsx') && readFileSync(join(base, f), 'utf-8').includes('<svg'))
      .map((f) => f.replace(/\\/g, '/'))
    expect(conSvg).toEqual(['components/ui/Icona.tsx'])
  })
})
