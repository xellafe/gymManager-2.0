// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import {
  AzioniTestata,
  BarraTestata,
  TestataProvider,
  TitoloTestata,
} from '../../src/renderer/src/components/ui/Testata'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const h = React.createElement
const onIndietro = vi.fn()

function Pagina(): React.JSX.Element {
  return h(
    'div',
    { 'data-testid': 'pagina' },
    h(TitoloTestata, {
      indietro: { etichetta: 'Clienti', onClick: onIndietro, 'data-testid': 'indietro' },
      children: 'Rossi Mario',
    }),
    h(AzioniTestata, { children: h('button', { 'data-testid': 'azione' }, 'Modifica') }),
  )
}

describe('Testata', () => {
  let container: HTMLDivElement
  let root: Root

  const uno = (selettore: string): HTMLElement | null => container.querySelector(selettore)
  const barra = (): HTMLElement => uno('header') as HTMLElement

  function monta(conPagina: boolean): void {
    act(() => {
      root.render(
        h(TestataProvider, {
          children: [
            h(BarraTestata, { key: 'barra', titolo: 'Sezione' }),
            conPagina ? h(Pagina, { key: 'pagina' }) : null,
          ],
        }),
      )
    })
  }

  beforeEach(() => {
    onIndietro.mockClear()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })
  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it('porta titolo e azioni della pagina nella barra, al posto del titolo della Shell', () => {
    monta(true)
    expect(barra().contains(uno('[data-testid="azione"]'))).toBe(true)
    expect(barra().querySelector('h2')?.textContent).toBe('Rossi Mario')
    expect(barra().querySelectorAll('h2')).toHaveLength(1)
    expect(uno('[data-testid="pagina"]')?.childElementCount).toBe(0)
  })

  it('il collegamento indietro mostra l’etichetta e richiama la pagina', () => {
    monta(true)
    const indietro = uno('[data-testid="indietro"]') as HTMLButtonElement
    expect(indietro.textContent).toBe('Clienti')
    act(() => indietro.click())
    expect(onIndietro).toHaveBeenCalledOnce()
  })

  it('smontando la pagina la barra torna al titolo della Shell, senza azioni', () => {
    monta(true)
    monta(false)
    expect(barra().querySelector('h2')?.textContent).toBe('Sezione')
    expect(barra().textContent).toBe('Sezione')
  })

  it('senza provider tutto resta sul posto', () => {
    act(() => root.render(h(Pagina)))
    const pagina = uno('[data-testid="pagina"]') as HTMLElement
    expect(pagina.querySelector('h2')?.textContent).toBe('Rossi Mario')
    expect(pagina.contains(uno('[data-testid="azione"]'))).toBe(true)
    expect(pagina.contains(uno('[data-testid="indietro"]'))).toBe(true)
  })
})
