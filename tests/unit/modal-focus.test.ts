// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import Modal from '../../src/renderer/src/components/ui/Modal'
import ConfirmDialog from '../../src/renderer/src/components/ui/ConfirmDialog'
import RestoreDialog from '../../src/renderer/src/components/backup/RestoreDialog'
import DriveRestoreDialog from '../../src/renderer/src/components/backup/DriveRestoreDialog'
import ResetPasswordDialog from '../../src/renderer/src/components/backup/ResetPasswordDialog'
import EmittiRicevutaForm from '../../src/renderer/src/components/receipts/EmittiRicevutaForm'
import ChiaveRecuperoModal from '../../src/renderer/src/components/sicurezza/ChiaveRecuperoModal'
import type { ClienteRow } from '../../src/types/shared'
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

/** Il Tab come nel browser: se nessuno lo ferma, il focus passa al controllo successivo. */
function premiTab(shiftKey = false): void {
  act(() => {
    const e = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, cancelable: true })
    document.dispatchEvent(e)
    if (e.defaultPrevented) return
    const tutti = Array.from(document.querySelectorAll<HTMLElement>('button, input'))
    const passo = shiftKey ? -1 : 1
    const i = tutti.indexOf(attivo())
    tutti[(i + passo + tutti.length) % tutti.length].focus()
  })
}

const pulsante = (id: string): React.ReactElement =>
  React.createElement('button', { key: id, type: 'button', id }, id)

describe('Modal: due finestre una sopra l’altra', () => {
  function Pila({ sopra }: { sopra: boolean }): React.ReactElement {
    const [aperta, setAperta] = React.useState(true)
    const [sottoAperta, setSottoAperta] = React.useState(true)
    return React.createElement(
      React.Fragment,
      null,
      finestra([React.createElement('input', { key: 'i', id: 'sotto' }), pulsante('salva')], {
        key: 'sotto',
        isOpen: sottoAperta,
        onClose: () => setSottoAperta(false),
        senzaPulsanteChiudi: true
      }),
      finestra([pulsante('uno'), pulsante('due'), pulsante('tre')], {
        key: 'sopra',
        isOpen: sopra && aperta,
        onClose: () => setAperta(false),
        senzaPulsanteChiudi: true
      })
    )
  }

  let spia: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    spia = vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body)
  })
  afterEach(() => spia.mockRestore())

  it('solo quella in cima gestisce Tab ed Esc; chiusa, torna quella sotto', async () => {
    await monta(React.createElement(Pila, { sopra: false }))
    await monta(React.createElement(Pila, { sopra: true }))
    expect(attivo().id).toBe('uno')
    const giro = (shift: boolean): string[] =>
      [1, 2, 3].map(() => {
        premiTab(shift)
        return attivo().id
      })
    expect(giro(false)).toEqual(['due', 'tre', 'uno'])
    expect(giro(true)).toEqual(['tre', 'due', 'uno'])

    tasto('Escape')
    expect(document.getElementById('uno')).toBeNull()
    expect(document.getElementById('sotto')).not.toBeNull()
    expect(attivo().id).toBe('sotto')
    premiTab()
    premiTab()
    expect(attivo().id).toBe('sotto')
    tasto('Escape')
    expect(document.getElementById('sotto')).toBeNull()
  })
})

describe('Modal: cambio di passo', () => {
  it('se il pulsante premuto sparisce, il focus resta nella finestra', async () => {
    function Passi(): React.ReactElement {
      const [fatto, setFatto] = React.useState(false)
      return finestra(
        fatto
          ? React.createElement('div', { key: 'esito' }, pulsante('chiudi'))
          : React.createElement(
              'button',
              { key: 'via', type: 'button', id: 'via', onClick: () => setFatto(true) },
              'Via'
            )
      )
    }
    await monta(React.createElement(Passi))
    await act(async () => attivo().click())
    expect(attivo().id).toBe('chiudi')
  })
})

describe('Emetti ricevuta: si può uscire anche senza dati', () => {
  const casi: [string, () => Promise<never>][] = [
    ['durante il caricamento', () => new Promise<never>(() => {})],
    ['se il caricamento fallisce', () => Promise.reject(new Error('X'))]
  ]

  it.each(casi)('%s c’è «Annulla»', async (_nome, risposta) => {
    Object.assign(window, {
      api: { ricevute: { vociPagabili: risposta }, settings: { get: risposta } }
    })
    const annulla = vi.fn()
    await monta(
      finestra(
        React.createElement(EmittiRicevutaForm, {
          clienteId: 1,
          cliente: { id: 1, nome: 'Mario', cognome: 'Greco' } as ClienteRow,
          onSuccess: nulla,
          onCancel: annulla
        }),
        { senzaPulsanteChiudi: true }
      )
    )
    const bottone = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Annulla'
    )
    expect(bottone).toBeTruthy()
    act(() => bottone!.click())
    expect(annulla).toHaveBeenCalled()
  })

  it('arrivati i dati, il focus va al primo campo', async () => {
    let arriva: (voci: never[]) => void = () => {}
    Object.assign(window, {
      api: {
        ricevute: { vociPagabili: () => new Promise<never[]>((ok) => (arriva = ok)) },
        settings: { get: () => Promise.resolve({}) }
      }
    })
    await monta(
      finestra(
        React.createElement(EmittiRicevutaForm, {
          clienteId: 1,
          cliente: { id: 1, nome: 'Mario', cognome: 'Greco' } as ClienteRow,
          onSuccess: nulla,
          onCancel: nulla
        }),
        { senzaPulsanteChiudi: true }
      )
    )
    expect(attivo().textContent).toBe('Annulla')
    await act(async () => arriva([]))
    expect(attivo().id).toBe('ricevuta-data')
  })
})

/** Invio come nel browser: su un pulsante è un clic, in un campo invia il form (jsdom non lo fa). */
async function premiInvio(): Promise<void> {
  await act(async () => {
    const el = attivo()
    if (el instanceof HTMLButtonElement) el.click()
    else el.closest('form')?.requestSubmit()
  })
}

const conTesto = (testo: string): HTMLButtonElement =>
  Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes(testo))!

/** Il form vero di «Emetti ricevuta», con una voce spuntata e tutto il necessario per emettere. */
async function montaEmetti(crea: () => Promise<unknown>): Promise<void> {
  const voce = {
    tipo: 'abbonamento',
    riferimentoId: 1,
    descrizione: 'Sala pesi',
    dataInizio: '2099-01-01',
    dataFine: '2099-12-31',
    prezzo: 45,
    stato_pagamento: 'pagato'
  }
  Object.assign(window, {
    api: {
      ricevute: { vociPagabili: () => Promise.resolve([voce]), crea },
      settings: { get: () => Promise.resolve({}) }
    }
  })
  await monta(
    finestra(
      React.createElement(EmittiRicevutaForm, {
        clienteId: 1,
        cliente: {
          id: 1,
          nome: 'Mario',
          cognome: 'Greco',
          data_nascita: '1980-01-01',
          via: 'Via Roma',
          civico: '1',
          cap: '10100',
          citta: 'Torino',
          provincia: 'TO'
        } as ClienteRow,
        onSuccess: nulla,
        onCancel: nulla
      }),
      { senzaPulsanteChiudi: true }
    )
  )
}

describe('Modal: la domanda sulle modifiche non salvate', () => {
  let spia: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    spia = vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body)
  })
  afterEach(() => spia.mockRestore())

  const chiusure: [string, () => void][] = [
    [
      'clic sullo sfondo',
      () => {
        // Nel browser il clic su un'area non attivabile toglie il focus dal campo
        attivo().blur()
        container.querySelector<HTMLElement>('[aria-hidden="true"].absolute')!.click()
      }
    ],
    ['Esc', () => void document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))]
  ]

  it.each(chiusure)('%s: Invio non emette la ricevuta', async (_nome, chiudi) => {
    const crea = vi.fn(() => new Promise<never>(() => {}))
    await montaEmetti(crea)
    const data = document.getElementById('ricevuta-data')!
    act(() => container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click())
    act(() => container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click())
    act(() => data.focus())

    await act(async () => chiudi())
    expect(attivo().textContent).toBe('Continua modifica')
    expect(data.closest('[inert]')).not.toBeNull()
    premiTab()
    expect(attivo().textContent).toBe('Scarta')
    premiTab()
    expect(attivo().textContent).toBe('Continua modifica')
    premiTab(true)
    expect(attivo().textContent).toBe('Scarta')
    premiTab(true)

    await premiInvio()
    expect(crea).not.toHaveBeenCalled()
    expect(container.querySelector('[role="alertdialog"]')).toBeNull()
    expect(data.closest('[inert]')).toBeNull()
    expect(attivo()).toBe(data)

    await act(async () => chiudi())
    await act(async () => tasto('Escape'))
    expect(container.querySelector('[role="alertdialog"]')).toBeNull()
    expect(attivo()).toBe(data)
  })

  it('emissione fallita: il focus torna su «Emetti», senza scorrere', async () => {
    await montaEmetti(() => {
      // Nel browser il pulsante disabilitato perde il focus
      attivo().blur()
      return Promise.reject(new Error('X'))
    })
    const emetti = container.querySelector<HTMLElement>('[data-testid="btn-emetti-ricevuta"]')!
    act(() => emetti.focus())
    const fuoco = vi.spyOn(HTMLElement.prototype, 'focus')
    await act(async () => emetti.click())
    expect(attivo()).toBe(emetti)
    expect(fuoco.mock.calls.length).toBeGreaterThan(0)
    for (const chiamata of fuoco.mock.calls) expect(chiamata[0]).toEqual({ preventScroll: true })
    fuoco.mockRestore()
  })

  it('tolta una riga libera, il focus va su «Riga libera»', async () => {
    await montaEmetti(() => new Promise<never>(() => {}))
    await act(async () => conTesto('riga libera').click())
    const togli = container.querySelector<HTMLElement>('button[aria-label="Elimina"]')!
    act(() => togli.focus())
    await act(async () => togli.click())
    expect(attivo()).toBe(conTesto('riga libera'))
  })
})

describe('Chiave di recupero: il Tab non esce', () => {
  it('gira tra i suoi controlli', async () => {
    const spia = vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body)
    await monta(
      React.createElement(
        React.Fragment,
        null,
        pulsante('barra'),
        React.createElement(ChiaveRecuperoModal, { chiave: 'ABCD', onClose: nulla })
      )
    )
    for (const shift of [false, false, false, false, true, true, true, true]) {
      premiTab(shift)
      expect(attivo().closest('[role="dialog"]')).not.toBeNull()
    }
    spia.mockRestore()
  })
})
