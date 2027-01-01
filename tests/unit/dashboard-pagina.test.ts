// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import React, { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import '../../src/renderer/src/i18n'
import DashboardPage from '../../src/renderer/src/pages/DashboardPage'
import { SettingsProvider } from '../../src/renderer/src/context/SettingsContext'
import { calcolaPeriodo } from '../../src/renderer/src/components/dashboard/PeriodSelector'
import type { DashboardPeriodo } from '../../src/renderer/src/components/dashboard/types'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const TUTTI = ['indicatori', 'scadenze', 'incassi', 'abbonamenti', 'tesseramenti', 'compleanni']

/** n scadenze di un tipo, `giorni` alla scadenza (negativi = già passate). */
function scadenze(n: number, giorni: number, tipo: 'certificato' | 'iscrizione' | 'abbonamento' = 'iscrizione') {
  return Array.from({ length: n }, (_, i) => ({
    cliente_id: i + 1,
    nome: `Nome${i}`,
    cognome: giorni < 0 ? 'Passata' : 'Prossima',
    tipo,
    nome_tipo: 'Annuale',
    data_scadenza: `2027-01-0${(i % 9) + 1}`,
    giorni_alla_scadenza: giorni,
  }))
}

describe('Dashboard', () => {
  let container: HTMLDivElement
  let root: Root
  let cambi: ReturnType<typeof vi.fn>
  let naviga: ReturnType<typeof vi.fn>

  async function monta(opzioni: { widgets?: string[]; scadenze?: unknown[]; senzaRicevuta?: number; incassiFalliti?: boolean } = {}): Promise<void> {
    const { widgets = TUTTI, senzaRicevuta = 0 } = opzioni
    ;(window as unknown as { api: unknown }).api = {
      settings: { get: vi.fn().mockResolvedValue({ dashboard_widgets: widgets }) },
      dashboard: {
        indicatori: vi.fn().mockResolvedValue({
          soci_attivi: 231,
          da_rinnovare: 4,
          certificati_in_scadenza: 5,
          certificati_scaduti: 3,
          iscrizioni_in_scadenza: 4,
          abbonamenti_in_scadenza: 3,
          incassi_pagati: 0,
          incassi_da_incassare: 1240,
        }),
        scadenze: vi.fn().mockResolvedValue(opzioni.scadenze ?? []),
        abbonamenti: vi.fn().mockResolvedValue([{ tipo_abbonamento_id: 1, nome: 'Sala pesi', colore: '#2563EB', totale: 12 }]),
        compleanni: vi.fn().mockResolvedValue([]),
        vociDaIncassare: vi.fn().mockResolvedValue([
          { tipo: 'abbonamento', voce_id: 1, cliente_id: 7, nome: 'Mario', cognome: 'Rossi', nome_tipo: '10 ingressi', data_inizio: '2026-12-01', data_scadenza: '2026-12-31', prezzo: 80 },
        ]),
        pagatiSenzaRicevuta: vi.fn().mockResolvedValue([]),
        incassi: vi.fn().mockResolvedValue({
          incassato: 3860,
          ricevute_emesse: 31,
          totale_ricevute: 3740,
          senza_ricevuta_voci: senzaRicevuta,
          senza_ricevuta_totale: senzaRicevuta * 50,
        }),
        tesseramenti: vi.fn().mockResolvedValue({ totale: 14 }),
      },
    }
    if (opzioni.incassiFalliti) {
      vi.mocked(window.api.dashboard.incassi).mockRejectedValue(new Error('boom'))
    }
    cambi = vi.fn()
    naviga = vi.fn()
    function Prova(): React.JSX.Element {
      const [periodo, setPeriodo] = useState<DashboardPeriodo>(() => calcolaPeriodo('mese_corrente'))
      return React.createElement(DashboardPage, {
        onNavigate: naviga,
        periodo,
        onPeriodoChange: (p: DashboardPeriodo) => {
          cambi(p)
          setPeriodo(p)
        },
      })
    }
    await act(async () => {
      root.render(React.createElement(SettingsProvider, null, React.createElement(Prova)))
    })
  }

  const q = <T extends HTMLElement = HTMLElement>(testid: string): T | null =>
    document.querySelector<T>(`[data-testid="${testid}"]`)
  const pulsante = (testo: string): HTMLButtonElement | undefined =>
    Array.from(document.querySelectorAll('button')).find((b) => b.textContent === testo)
  const finestra = (): HTMLElement | null => document.querySelector('[role="dialog"]')
  const menu = (): HTMLButtonElement => q<HTMLButtonElement>('periodo-select')!

  async function clic(el: HTMLElement | null | undefined): Promise<void> {
    await act(async () => {
      el!.click()
    })
  }

  async function scegli(testid: string): Promise<void> {
    await act(async () => {
      menu().focus()
      menu().click()
    })
    await clic(q(testid))
  }

  async function scrivi(etichetta: 'Dal' | 'Al', valore: string): Promise<void> {
    const label = Array.from(finestra()!.querySelectorAll('label')).find((l) => l.textContent === etichetta)!
    const campo = document.getElementById(label.htmlFor) as HTMLInputElement
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(campo, valore)
      campo.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
  })

  describe('periodo', () => {
    it('«Quest’anno» cambia subito il periodo', async () => {
      await monta()
      await scegli('periodo-anno_corrente')
      expect(cambi).toHaveBeenCalledWith(calcolaPeriodo('anno_corrente'))
      expect(finestra()).toBeNull()
    })

    it('«Personalizzato…» apre la finestra senza cambiare periodo; Annulla ed Esc lasciano tutto com’è', async () => {
      await monta()
      await scegli('periodo-personalizzato')
      expect(finestra()?.textContent).toContain('Periodo personalizzato')
      expect(cambi).not.toHaveBeenCalled()
      await clic(pulsante('Annulla'))
      expect(finestra()).toBeNull()
      expect(document.activeElement).toBe(menu())

      await scegli('periodo-personalizzato')
      await act(async () => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      })
      expect(finestra()).toBeNull()
      expect(cambi).not.toHaveBeenCalled()
    })

    it('Dal dopo Al: errore nello spazio riservato e periodo invariato', async () => {
      await monta()
      await scegli('periodo-personalizzato')
      const errore = finestra()!.querySelector('[role="alert"]')!
      expect(errore.textContent).toBe('')
      await scrivi('Dal', '2026-12-10')
      await scrivi('Al', '2026-12-01')
      await clic(pulsante('Applica'))
      expect(errore.textContent).toBe('«Dal» deve venire prima di «Al».')
      expect(finestra()).not.toBeNull()
      expect(cambi).not.toHaveBeenCalled()
    })

    it('Applica con date valide cambia periodo e riporta il focus sul menu; la finestra si può riaprire', async () => {
      await monta()
      await scegli('periodo-personalizzato')
      await scrivi('Dal', '2026-01-10')
      await scrivi('Al', '2026-02-20')
      await clic(pulsante('Applica'))
      expect(cambi).toHaveBeenCalledWith({ tipo: 'personalizzato', dal: '2026-01-10', al: '2026-02-20' })
      expect(finestra()).toBeNull()
      expect(document.activeElement).toBe(menu())
      expect(container.textContent).toContain('Dal 10/01/2026 al 20/02/2026')

      await scegli('periodo-personalizzato')
      expect(finestra()).not.toBeNull()
    })
  })

  describe('Scadenze', () => {
    const righe = (): string[] =>
      Array.from(q('widget-scadenze')!.querySelectorAll('li')).map((li) =>
        li.textContent!.includes('Passata') ? 'passata' : 'prossima',
      )

    it.each([
      // prossime, passate, righe mostrate da chiuso
      [6, 6, ['passata', 'prossima', 'prossima', 'prossima']],
      [2, 5, ['passata', 'passata', 'prossima', 'prossima']],
      [6, 0, ['prossima', 'prossima', 'prossima', 'prossima']],
      [0, 5, ['passata', 'passata', 'passata', 'passata']],
      [1, 1, ['passata', 'prossima']],
    ])('%i prossime e %i passate: 1 + 3, e il gruppo corto lascia posto all’altro', async (pross, pass, attese) => {
      await monta({ scadenze: [...scadenze(pross, 3), ...scadenze(pass, -2)] })
      expect(righe()).toEqual(attese)
    })

    it('«Già passate» prima di «Prossime»; «Mostra tutte» si richiude cambiando filtro', async () => {
      await monta({ scadenze: [...scadenze(6, 3), ...scadenze(1, -2)] })
      const titoli = Array.from(q('widget-scadenze')!.querySelectorAll('h4')).map((h) => h.textContent)
      expect(titoli).toEqual(['Già passate (1)', 'Prossime (6)'])
      await clic(pulsante('Mostra tutte (7)'))
      expect(righe()).toHaveLength(7)
      await clic(pulsante('Mostra meno'))
      expect(righe()).toHaveLength(4)
      await clic(pulsante('Mostra tutte (7)'))
      await clic(q('filtro-scadenze-iscrizione'))
      expect(righe()).toHaveLength(4)
      await clic(q('filtro-scadenze-tutte'))
      expect(righe()).toHaveLength(4)
    })

    it('il nome tagliato si legge per intero nel suggerimento', async () => {
      await monta({ scadenze: scadenze(1, 3) })
      vi.useFakeTimers()
      const nome = q('widget-scadenze')!.querySelector<HTMLElement>('li .truncate')!
      Object.defineProperty(nome, 'scrollWidth', { value: 300 })
      Object.defineProperty(nome, 'clientWidth', { value: 100 })
      await act(async () => {
        nome.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
        vi.advanceTimersByTime(400)
      })
      expect(document.querySelector('[role="tooltip"]')?.textContent).toBe(nome.textContent)
      vi.useRealTimers()
    })

    it('i conteggi non cambiano col filtro attivo; filtro vuoto ha il suo messaggio', async () => {
      await monta({ scadenze: [...scadenze(2, 3, 'certificato'), ...scadenze(1, 3, 'abbonamento')] })
      const conteggi = (): (string | null)[] =>
        ['tutte', 'certificato', 'iscrizione', 'abbonamento'].map((f) => q(`filtro-scadenze-${f}`)!.textContent)
      const prima = conteggi()
      expect(prima).toEqual(['Tutte 3', 'Certificati 2', 'Iscrizioni 0', 'Abbonamenti 1'])
      await clic(q('filtro-scadenze-iscrizione'))
      expect(conteggi()).toEqual(prima)
      expect(q('filtro-scadenze-iscrizione')!.getAttribute('aria-pressed')).toBe('true')
      expect(q('widget-scadenze')!.textContent).toContain('Nessuna scadenza di questo tipo.')
    })
  })

  describe('riquadri', () => {
    it('ogni numero segue il suo riquadro', async () => {
      await monta()
      expect(q('riepilogo-clienti')!.textContent).toContain('231Clienti attivi')
      expect(q('riepilogo-clienti')!.textContent).toContain('14Nuovi Iscritti')
      expect(q('riepilogo-incassi')!.textContent).toContain('1 voce')
      expect(q('riepilogo-incassi')!.textContent).toContain('31 ricevute')
      expect(q('da-gestire-da-incassare')).toBeNull()
      expect(q('da-gestire-senza-ricevuta')).toBeNull()
      expect(q('widget-abbonamenti')).not.toBeNull()
    })

    it('«abbonamenti» governa Clienti attivi, «tesseramenti» Nuovi Iscritti', async () => {
      await monta({ widgets: ['indicatori', 'tesseramenti'] })
      expect(q('riepilogo-clienti')!.textContent).not.toContain('Clienti attivi')
      expect(q('riepilogo-clienti')!.textContent).toContain('Nuovi Iscritti')
      expect(q('riepilogo-incassi')).toBeNull()
      expect(q('widget-abbonamenti')).toBeNull()
    })

    it('senza numeri la scheda Clienti non c’è', async () => {
      await monta({ widgets: ['incassi'] })
      expect(q('riepilogo-clienti')).toBeNull()
      expect(q('riepilogo-incassi')).not.toBeNull()
    })

    it('senza schede non c’è il riepilogo, e «Da incassare» torna in «Da gestire»', async () => {
      await monta({ widgets: ['indicatori'] })
      expect(q('widget-andamento')).toBeNull()
      expect(q('da-gestire-da-incassare')!.textContent).toContain('1.240,00')
      await clic(q('da-gestire-da-incassare'))
      expect(finestra()!.textContent).toContain('10 ingressi')
    })

    it('«Pagamenti senza ricevuta» compare solo se ce ne sono e apre l’elenco', async () => {
      await monta({ senzaRicevuta: 3 })
      const riga = q('da-gestire-senza-ricevuta')!
      expect(riga.textContent).toContain('3 pagamenti nel periodo')
      expect(riga.textContent).toContain('150,00')
      await clic(riga)
      expect(finestra()!.textContent).toContain('Pagamenti senza ricevuta')
    })

    it('con «Da gestire» spento i pagamenti senza ricevuta si aprono dalla scheda Incassi', async () => {
      await monta({ widgets: ['incassi'], senzaRicevuta: 3 })
      expect(q('riepilogo-incassi')!.textContent).toContain('3 pagamenti senza ricevuta')
      await clic(document.querySelector<HTMLElement>('[aria-label="Vedi quali pagamenti sono senza ricevuta"]'))
      expect(finestra()!.textContent).toContain('Pagamenti senza ricevuta')
    })

    it('la riga nella scheda Incassi non c’è se c’è «Da gestire» o se non ci sono pagamenti', async () => {
      await monta({ widgets: ['incassi', 'indicatori'], senzaRicevuta: 3 })
      expect(q('riepilogo-incassi')!.textContent).not.toContain('senza ricevuta')
      await act(async () => root.unmount())
      root = createRoot(container)
      await monta({ widgets: ['incassi'] })
      expect(q('riepilogo-incassi')!.textContent).not.toContain('senza ricevuta')
    })

    it('mentre il periodo si ricarica il riepilogo è aria-busy', async () => {
      // A gennaio «quest'anno» e «questo mese» coincidono e non si ricarica nulla
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 5, 15) })
      onTestFinished(() => void vi.useRealTimers())
      await monta()
      const riepilogo = q('widget-andamento')!
      expect(riepilogo.getAttribute('aria-busy')).toBe('false')
      let finisci = (): void => {}
      vi.mocked(window.api.dashboard.tesseramenti).mockReturnValueOnce(
        new Promise((r) => {
          finisci = () => r({ totale: 20 })
        }),
      )
      await scegli('periodo-anno_corrente')
      expect(riepilogo.getAttribute('aria-busy')).toBe('true')
      expect(q('riepilogo-clienti')!.textContent).toContain('14Nuovi Iscritti')
      await act(async () => finisci())
      expect(riepilogo.getAttribute('aria-busy')).toBe('false')
      expect(q('riepilogo-clienti')!.textContent).toContain('20Nuovi Iscritti')
    })

    it('senza i dati del periodo non si scrive «0 ricevute»', async () => {
      await monta({ incassiFalliti: true })
      expect(q('riepilogo-incassi')!.textContent).toContain('—Incassato')
      expect(q('riepilogo-incassi')!.textContent).not.toContain('ricevute')
    })

    it('«Vedi quali» apre le voci e «Apri scheda» porta al cliente', async () => {
      await monta()
      await clic(pulsante('Vedi quali'))
      await clic(pulsante('Apri scheda'))
      expect(naviga).toHaveBeenCalledWith('clients', { clienteId: 7 })
    })

    it('tutti spenti: solo il rimando alle Impostazioni', async () => {
      await monta({ widgets: [] })
      expect(container.querySelectorAll('section')).toHaveLength(0)
      await clic(pulsante('Vai alle Impostazioni'))
      expect(naviga).toHaveBeenCalledWith('settings')
    })
  })
})
