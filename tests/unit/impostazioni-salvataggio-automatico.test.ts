// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import SettingsPage from '../../src/renderer/src/pages/SettingsPage'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/**
 * Le impostazioni si salvano da sole (niente pulsante «Salva»): prima una modifica fatta
 * uscendo dalla pagina senza premere «Salva» andava persa.
 */

const PAUSA_MS = 700

const IMPOSTAZIONI = {
  theme: 'system',
  language: 'it',
  primaryColor: '59,130,246',
  expiry_warning_days_certificates: 30,
  expiry_warning_days_memberships: 30,
  expiry_warning_days_subscriptions: 30,
  dicitura_pie: '',
  receipt_start_number: 1,
  receipt_start_number_year: 0,
  dashboard_widgets: ['indicatori'],
  ragione_sociale: 'Palestra',
  indirizzo_attivita: '',
  codice_fiscale_piva: '',
  logo_base64: '',
  backup_on_close: true,
  backup_dir: '',
  backup_periodic_enabled: false,
  backup_periodic_hours: 6,
  backup_retention: 10,
  receipt_download_dir: '',
  receipt_last_dir: '',
  last_seen_version: '',
  pin_visibile: false
}

/** Finto `window.api`: ogni metodo non elencato risolve `undefined`. */
function fintaApi(sovrascritture: Record<string, unknown>): unknown {
  const nodo = (percorso: string): unknown =>
    new Proxy(() => Promise.resolve(undefined), {
      get: (_t, prop: string) => {
        const p = percorso ? `${percorso}.${prop}` : prop
        if (p in sovrascritture) return sovrascritture[p]
        if (prop === 'then') return undefined
        return nodo(p)
      }
    })
  return nodo('')
}

function scrivi(input: HTMLInputElement, valore: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, valore)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

const attendi = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

describe('Impostazioni: salvataggio automatico', () => {
  let container: HTMLDivElement
  let root: Root
  let set: ReturnType<typeof vi.fn>

  beforeEach(async () => {
    set = vi.fn().mockResolvedValue(undefined)
    ;(window as unknown as { api: unknown }).api = fintaApi({
      'settings.get': vi.fn().mockResolvedValue(IMPOSTAZIONI),
      'settings.set': set,
      'ricevute.ultimoNumero': vi.fn().mockResolvedValue(0),
      'sicurezza.stato': vi.fn().mockResolvedValue({
        recuperoAttivo: false,
        pinAttivo: false,
        pinBloccatoFino: null,
        pinDisponibile: true
      }),
      'backup.drive.isConnected': vi.fn().mockResolvedValue(false),
      'app.getVersion': vi.fn().mockResolvedValue('0.0.0'),
      'changelog.getCurrent': vi.fn().mockResolvedValue([]),
      'sync.status': vi.fn().mockResolvedValue(null),
      on: vi.fn(() => () => {})
    })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root.render(React.createElement(SettingsPage))
    })
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const campo = (id: string): HTMLInputElement =>
    container.querySelector(`#${id}`) as HTMLInputElement

  it('non salva nulla al semplice caricamento', async () => {
    await act(() => attendi(PAUSA_MS))
    expect(set).not.toHaveBeenCalled()
  })

  it('non mostra più il pulsante «Salva»', () => {
    expect(container.querySelector('button[type="submit"]')).toBeNull()
  })

  it('salva da solo, dopo una breve pausa, solo il campo modificato', async () => {
    await act(async () => {
      scrivi(campo('settings-ragione-sociale'), 'Palestra Nuova')
    })
    expect(set).not.toHaveBeenCalled()
    await act(() => attendi(PAUSA_MS))
    expect(set).toHaveBeenCalledTimes(1)
    expect(set).toHaveBeenCalledWith({ ragione_sociale: 'Palestra Nuova' })
  })

  it("il numero iniziale delle ricevute viene ancorato all'anno corrente", async () => {
    await act(async () => {
      scrivi(campo('settings-start-number'), '50')
    })
    await act(() => attendi(PAUSA_MS))
    expect(set).toHaveBeenCalledWith({
      receipt_start_number: 50,
      receipt_start_number_year: new Date().getFullYear()
    })
  })

  it('un valore non valido non viene salvato e mostra l’errore', async () => {
    await act(async () => {
      scrivi(campo('settings-warning-days-cert'), '0')
    })
    await act(() => attendi(PAUSA_MS))
    expect(set).not.toHaveBeenCalled()
    expect(container.querySelector('#settings-warning-days-cert-error')).not.toBeNull()
  })

  it('uscendo dalla pagina prima della pausa la modifica viene comunque salvata', async () => {
    await act(async () => {
      scrivi(campo('settings-ragione-sociale'), 'Uscita rapida')
    })
    act(() => root.unmount())
    expect(set).toHaveBeenCalledWith({ ragione_sociale: 'Uscita rapida' })
    // afterEach smonta di nuovo: ricrea una radice vuota
    root = createRoot(container)
  })
})
