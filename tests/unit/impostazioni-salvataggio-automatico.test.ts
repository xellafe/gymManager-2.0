// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import SettingsPage from '../../src/renderer/src/pages/SettingsPage'
import '../../src/renderer/src/i18n'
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
  const drive = { collegato: vi.fn(() => false), disconnetti: vi.fn() }

  beforeEach(async () => {
    set = vi.fn().mockResolvedValue(undefined)
    drive.collegato.mockReturnValue(expect.getState().currentTestName?.includes('Drive') ?? false)
    // jsdom non ha matchMedia: serve ad applicare il tema «sistema» dopo il salvataggio
    window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: () => {} })
    ;(window as unknown as { api: unknown }).api = fintaApi({
      'settings.get': vi.fn().mockResolvedValue(IMPOSTAZIONI),
      'settings.set': set,
      'sicurezza.stato': vi.fn().mockResolvedValue({
        recuperoAttivo: false,
        pinAttivo: false,
        pinBloccatoFino: null,
        pinDisponibile: true
      }),
      'backup.drive.isConnected': vi.fn(() => Promise.resolve(drive.collegato())),
      'backup.drive.disconnect': drive.disconnetti,
      'app.getVersion': vi.fn().mockResolvedValue('0.0.0'),
      'changelog.getCurrent': vi.fn().mockResolvedValue([]),
      'sync.status': vi.fn().mockResolvedValue(null),
      'ricevute.numerazione': vi.fn().mockResolvedValue([]),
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

  const stato = (): string =>
    container.querySelector('[data-testid="stato-salvataggio"]')!.textContent ?? ''

  it('dice se è tutto salvato, se sta salvando e perché non ha salvato', async () => {
    expect(stato()).toBe('Impostazioni salvate')
    await act(async () => {
      scrivi(campo('settings-ragione-sociale'), 'Altra')
    })
    expect(stato()).toBe('Salvataggio…')
    await act(() => attendi(PAUSA_MS))
    expect(stato()).toBe('Impostazioni salvate')
    await act(async () => {
      scrivi(campo('settings-warning-days-cert'), '0')
    })
    await act(() => attendi(PAUSA_MS))
    expect(stato()).toBe('Non salvato: il preavviso deve essere tra 1 e 365 giorni.')
  })

  it('se il salvataggio fallisce lo dice in testata', async () => {
    set.mockRejectedValueOnce(new Error('disco pieno'))
    await act(async () => {
      scrivi(campo('settings-ragione-sociale'), 'Altra')
    })
    await act(() => attendi(PAUSA_MS))
    expect(stato()).toBe('Non salvato: operazione non riuscita.')
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="btn-riprova-salvataggio"]')!.click()
    })
    expect(set).toHaveBeenCalledTimes(2)
    expect(set).toHaveBeenLastCalledWith({ ragione_sociale: 'Altra' })
    expect(stato()).toBe('Impostazioni salvate')
    expect(container.querySelector('[data-testid="btn-riprova-salvataggio"]')).toBeNull()
    // Il pulsante sparisce: il focus passa allo stato, non cade sul body
    expect(document.activeElement).toBe(container.querySelector('[data-testid="stato-salvataggio"]'))
  })

  it('il colore scritto a mano si salva solo quando è completo', async () => {
    const colore = campo('settings-color-hex')
    await act(async () => {
      scrivi(colore, '#12')
    })
    await act(() => attendi(PAUSA_MS))
    expect(set).not.toHaveBeenCalled()
    await act(async () => {
      colore.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    })
    expect(stato()).toBe('Non salvato: il colore deve essere nel formato #RRGGBB.')
    await act(async () => {
      scrivi(colore, '#102030')
    })
    await act(() => attendi(PAUSA_MS))
    expect(set).toHaveBeenCalledWith({ primaryColor: '16,32,48' })
  })

  it('un errore di Drive rimasto non nasconde l’esito del backup successivo', async () => {
    const clic = async (testo: string): Promise<void> => {
      const b = [...container.querySelectorAll('button')].find((x) => x.textContent === testo)!
      await act(async () => b.click())
    }
    drive.disconnetti.mockRejectedValueOnce(new Error('rete'))
    await clic('Disconnetti')
    expect(container.textContent).toContain('Errore durante la connessione')
    await clic('Backup su Drive')
    expect(container.textContent).not.toContain('Errore durante la connessione')
    expect(container.textContent).toContain('Backup caricato su Google Drive.')
  })

  it('ha una voce d’indice per ogni sezione', () => {
    const voci = [...container.querySelectorAll('nav a')]
    expect(voci).toHaveLength(8)
    for (const voce of voci) {
      expect(container.querySelector(voce.getAttribute('href')!)).not.toBeNull()
    }
  })
})
