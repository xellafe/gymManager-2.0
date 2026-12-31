// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import Modal from '../../src/renderer/src/components/ui/Modal'
import ConfirmDialog from '../../src/renderer/src/components/ui/ConfirmDialog'
import RestoreDialog from '../../src/renderer/src/components/backup/RestoreDialog'
import DriveRestoreDialog from '../../src/renderer/src/components/backup/DriveRestoreDialog'
import ResetPasswordDialog from '../../src/renderer/src/components/backup/ResetPasswordDialog'
import '../../src/renderer/src/i18n'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  Object.assign(window, { api: { backup: { drive: { list: vi.fn().mockResolvedValue([]) } } } })
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

async function monta(elemento: React.ReactElement): Promise<void> {
  await act(async () => root.render(elemento))
}

const attivo = (): HTMLElement => document.activeElement as HTMLElement
const nulla = (): void => {}

function finestra(contenuto: React.ReactNode, extra: Record<string, unknown> = {}): React.ReactElement {
  return React.createElement(Modal, {
    isOpen: true,
    onClose: nulla,
    title: 'Titolo',
    children: contenuto,
    ...extra
  })
}

function tasto(key: string, shiftKey = false): void {
  act(() => void document.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey })))
}

describe('Modal: focus iniziale', () => {
  it('va al primo campo del form, non alla «×» né al primo pulsante', async () => {
    await monta(
      finestra([
        React.createElement('button', { key: 'b', type: 'button' }, 'Aiuto'),
        React.createElement('input', { key: 'r', id: 'sola-lettura', readOnly: true }),
        React.createElement('input', { key: 'i', id: 'nome' })
      ])
    )
    expect(attivo().id).toBe('nome')
  })

  it('un elenco a tendina vale come campo', async () => {
    await monta(
      finestra([
        React.createElement('button', { key: 't', type: 'button', role: 'combobox', id: 'tipo' }),
        React.createElement('input', { key: 'i', id: 'data', type: 'date' })
      ])
    )
    expect(attivo().id).toBe('tipo')
  })

  it('rispetta autoFocus', async () => {
    await monta(
      finestra([
        React.createElement('input', { key: 'a', id: 'uno' }),
        React.createElement('input', { key: 'b', id: 'due', autoFocus: true })
      ])
    )
    expect(attivo().id).toBe('due')
  })

  it('senza campi va al primo pulsante che non è la «×»', async () => {
    await monta(finestra(React.createElement('button', { type: 'button', id: 'ok' }, 'Ok')))
    expect(attivo().id).toBe('ok')
  })

  it('il pannello non mostra l’anello di focus', async () => {
    await monta(finestra(null, { senzaPulsanteChiudi: true }))
    expect(attivo().className).toContain('focus-visible:ring-0')
  })

  it('alla chiusura torna dove era, anche con autoFocus dentro', async () => {
    const fuori = document.createElement('button')
    document.body.appendChild(fuori)
    fuori.focus()
    const figli = React.createElement('input', { autoFocus: true })
    await monta(finestra(figli))
    await monta(finestra(figli, { isOpen: false }))
    expect(attivo()).toBe(fuori)
    fuori.remove()
  })

  it('il Tab gira dentro la finestra, anche se il focus era finito fuori', async () => {
    // jsdom non calcola offsetParent: senza, il filtro della trappola scarterebbe tutto
    const spia = vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body)
    await monta(
      finestra(
        [
          React.createElement('input', { key: 'i', id: 'primo' }),
          React.createElement('button', { key: 'b', type: 'button', id: 'ultimo' }, 'Ok')
        ],
        { senzaPulsanteChiudi: true }
      )
    )
    act(() => document.getElementById('ultimo')!.focus())
    tasto('Tab')
    expect(attivo().id).toBe('primo')
    tasto('Tab', true)
    expect(attivo().id).toBe('ultimo')
    act(() => attivo().blur())
    tasto('Tab')
    expect(attivo().id).toBe('primo')
    spia.mockRestore()
  })
})

describe('Conferme distruttive: il focus parte dal pulsante sicuro', () => {
  const casi: [string, React.ReactElement][] = [
    [
      'conferma',
      React.createElement(ConfirmDialog, {
        isOpen: true,
        onClose: nulla,
        onConfirm: nulla,
        title: 'Elimina',
        message: 'Sicuro?',
        variant: 'danger'
      })
    ],
    ['ripristino da file', React.createElement(RestoreDialog, { isOpen: true, onClose: nulla })],
    ['ripristino da Drive', React.createElement(DriveRestoreDialog, { isOpen: true, onClose: nulla })],
    ['reimposta password', React.createElement(ResetPasswordDialog, { isOpen: true, onClose: nulla })]
  ]

  it.each(casi)('%s: «Annulla», senza la «×»', async (_nome, elemento) => {
    await monta(elemento)
    expect(attivo().textContent).toBe('Annulla')
    expect(container.querySelector('button[aria-label="Chiudi"]')).toBeNull()
  })
})
