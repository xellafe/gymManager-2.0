// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import CartellaCampo, {
  type ChiaveCartella
} from '../../src/renderer/src/components/settings/CartellaCampo'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/**
 * Regressione: la cartella (ricevute, backup) scelta con «Sfoglia…» restava solo nello stato del modulo
 * e si perdeva uscendo dalla pagina senza premere «Salva» (in fondo alla pagina).
 * Ora la scelta è persistita subito.
 */
describe.each<[ChiaveCartella]>([['receipt_download_dir'], ['backup_dir']])('CartellaCampo (%s)', (chiave) => {
  let container: HTMLDivElement
  let root: Root
  let set: ReturnType<typeof vi.fn>
  let showOpenDialog: ReturnType<typeof vi.fn>

  async function monta(iniziale: string): Promise<void> {
    set = vi.fn().mockResolvedValue(undefined)
    showOpenDialog = vi.fn().mockResolvedValue({ canceled: false, filePaths: ['D:\\Ricevute'] })
    ;(window as unknown as { api: unknown }).api = {
      settings: { get: vi.fn().mockResolvedValue({ [chiave]: iniziale }), set },
      dialog: { showOpenDialog }
    }
    await act(async () => {
      root.render(
        React.createElement(CartellaCampo, {
          chiave,
          id: 'campo-cartella',
          labelKey: 'label',
          placeholderKey: 'placeholder',
          helpKey: 'help'
        })
      )
    })
  }

  function input(): HTMLInputElement {
    return container.querySelector('#campo-cartella') as HTMLInputElement
  }

  function pulsanti(): HTMLButtonElement[] {
    return Array.from(container.querySelectorAll('button'))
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

  it('mostra la cartella già salvata', async () => {
    await monta('C:\\Salvata')
    expect(input().value).toBe('C:\\Salvata')
  })

  it('salva subito la cartella scelta con «Sfoglia…»', async () => {
    await monta('')
    await act(async () => {
      pulsanti()[0].click()
    })
    expect(set).toHaveBeenCalledWith({ [chiave]: 'D:\\Ricevute' })
    expect(input().value).toBe('D:\\Ricevute')
  })

  it('non salva nulla se la scelta viene annullata', async () => {
    await monta('')
    showOpenDialog.mockResolvedValue({ canceled: true, filePaths: [] })
    await act(async () => {
      pulsanti()[0].click()
    })
    expect(set).not.toHaveBeenCalled()
  })

  it('«Ripristina» salva subito la cartella vuota', async () => {
    await monta('C:\\Salvata')
    await act(async () => {
      pulsanti()[1].click()
    })
    expect(set).toHaveBeenCalledWith({ [chiave]: '' })
    expect(input().value).toBe('')
  })

  it('se il salvataggio fallisce mostra un errore e mantiene il valore precedente', async () => {
    await monta('C:\\Salvata')
    set.mockRejectedValue(new Error('disco'))
    await act(async () => {
      pulsanti()[0].click()
    })
    expect(input().value).toBe('C:\\Salvata')
    expect(container.querySelector('[role="alert"]')).not.toBeNull()
  })
})
