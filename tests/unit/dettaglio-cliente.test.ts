// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import '../../src/renderer/src/i18n'
import ClientDetail from '../../src/renderer/src/components/clients/ClientDetail'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const CLIENTE = {
  id: 7,
  numero_tessera: '0142',
  nome: 'Mario',
  cognome: 'Rossi',
  codice_fiscale: 'RSSMRA85M01H501Q',
  data_nascita: '1985-08-01',
  sesso: 'M',
  via: 'Via Roma',
  civico: '12',
  cap: '10100',
  citta: 'Torino',
  provincia: 'TO',
  email: 'mario@example.it',
  telefono: '+39 333',
  note: 'Chiamare dopo le 18.',
  tutore_id: null,
  stato: 'attivo',
  cert_scadenza: '2999-05-20',
  cert_tipo: 'agonistico',
  data_inserimento: '2026-01-10 09:30:00',
}
const CERT = { id: 1, cliente_id: 7, tipo: 'agonistico', data_scadenza: '2999-05-20', data_inserimento: '2026-05-20 09:30:00' }
const ISC = {
  id: 1, cliente_id: 7, tipo_iscrizione_id: 1, data_inizio: '2026-09-01', data_scadenza: '2999-08-31',
  prezzo: 50, stato_pagamento: 'pagato', stato: 'attiva',
}
const ISC_VECCHIA = { ...ISC, id: 2, data_inizio: '2025-09-01', data_scadenza: '2026-08-31', stato: 'scaduta' }
const abbonamento = (id: number, tipo: number, al: string, stato_pagamento = 'pagato', stato = 'attivo') => ({
  id, cliente_id: 7, tipo_abbonamento_id: tipo, data_inizio: '2026-12-01', data_scadenza: al,
  prezzo: 80, stato_pagamento, stato,
})
const RICEVUTA = {
  id: 31, numero: 87, anno: 2026, data_emissione: '2026-12-01', cliente_id: 7,
  intestatario_nome: 'Mario', intestatario_cognome: 'Rossi', totale: 45,
  metodo_pagamento: 'pos', stato: 'emessa', data_annullamento: null,
}

type Dati = {
  cliente?: Record<string, unknown>
  certificati?: unknown[]
  iscrizione?: unknown
  iscrizioni?: unknown[]
  abbonamenti?: unknown[]
  ricevute?: unknown[]
  libere?: unknown[]
  tutelati?: unknown[]
}

describe('Dettaglio cliente', () => {
  let container: HTMLDivElement
  let root: Root
  let api: ReturnType<typeof creaApi>
  const onBack = vi.fn()
  const onClienteUpdated = vi.fn()
  const onOpenCliente = vi.fn()
  const onVediRicevute = vi.fn()

  function creaApi(d: Dati) {
    const iscrizione = d.iscrizione === undefined ? ISC : d.iscrizione
    return {
      clienti: {
        get: vi.fn().mockResolvedValue({ ...CLIENTE, ...d.cliente }),
        tutelati: vi.fn().mockResolvedValue(d.tutelati ?? []),
        anonimizza: vi.fn().mockResolvedValue(undefined),
        list: vi.fn().mockResolvedValue([]),
      },
      certificati: {
        list: vi.fn().mockResolvedValue(d.certificati ?? [CERT]),
        rimuovi: vi.fn().mockResolvedValue(undefined),
        add: vi.fn(),
      },
      iscrizioni: {
        getAttiva: vi.fn().mockResolvedValue(iscrizione),
        list: vi.fn().mockResolvedValue(d.iscrizioni ?? (iscrizione ? [iscrizione, ISC_VECCHIA] : [])),
        setPagamento: vi.fn().mockResolvedValue(undefined),
        invalida: vi.fn().mockResolvedValue(undefined),
        updateDate: vi.fn(),
      },
      abbonamenti: {
        list: vi.fn().mockResolvedValue(d.abbonamenti ?? [abbonamento(11, 1, '2999-12-14', 'da_incassare')]),
        setPagamento: vi.fn().mockResolvedValue(undefined),
        invalida: vi.fn().mockResolvedValue(undefined),
        updateDate: vi.fn(),
      },
      catalogo: {
        tipiIscrizione: { list: vi.fn().mockResolvedValue([{ id: 1, nome: 'Iscrizione annuale', durata_mesi: 12, prezzo_default: 50, stato: 'attivo' }]) },
        tipiAbbonamento: { list: vi.fn().mockResolvedValue([
          { id: 1, nome: '10 ingressi', colore: '#EA580C', durata_mesi: 1, prezzo_default: 80, stato: 'attivo' },
          { id: 2, nome: 'Sala pesi', colore: '#2563EB', durata_mesi: 1, prezzo_default: 45, stato: 'attivo' },
        ]) },
      },
      ricevute: {
        list: vi.fn().mockResolvedValue(d.ricevute ?? [RICEVUTA]),
        annulla: vi.fn().mockResolvedValue({ ...RICEVUTA, stato: 'annullata' }),
        vociPagabili: vi.fn().mockResolvedValue(d.libere ?? []),
        crea: vi.fn().mockResolvedValue({ ...RICEVUTA, id: 32, numero: 88, righe: [] }),
      },
      pdf: { genera: vi.fn().mockResolvedValue('') },
      settings: { get: vi.fn().mockResolvedValue({}) },
    }
  }

  async function monta(d: Dati = {}): Promise<void> {
    api = creaApi(d)
    ;(window as unknown as { api: unknown }).api = api
    await act(async () => {
      root.render(React.createElement(ClientDetail, { clienteId: 7, onBack, onClienteUpdated, onOpenCliente, onVediRicevute }))
    })
  }

  beforeEach(() => {
    vi.clearAllMocks()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })
  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const q = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`)
  const testo = (): string => container.textContent ?? ''
  const voci = (): string[] => Array.from(document.querySelectorAll('[role="menuitem"]')).map((v) => v.textContent ?? '')
  const pulsante = (nome: string, dentro: ParentNode = document): HTMLButtonElement | undefined =>
    Array.from(dentro.querySelectorAll('button')).find((b) => b.textContent === nome || b.getAttribute('aria-label') === nome)
  const finestra = (): HTMLElement | null => document.querySelector('[role="dialog"]')
  const clic = async (el: Element | null | undefined): Promise<void> => {
    expect(el, 'elemento da premere').toBeTruthy()
    await act(async () => (el as HTMLElement).click())
  }
  const voce = async (nome: string): Promise<void> =>
    clic(Array.from(document.querySelectorAll('[role="menuitem"]')).find((v) => v.textContent === nome))
  const conferma = async (nome: string): Promise<void> => clic(pulsante(nome, finestra()!))

  // ── Certificato ───────────────────────────────────────────────────────────

  it('con il certificato il menu ha «Aggiorna» e «Rimuovi»', async () => {
    await monta()
    await clic(q('btn-azioni-certificato'))
    expect(voci()).toEqual(['Aggiorna', 'Rimuovi'])
  })

  it('senza certificato il menu ha solo «Aggiungi»', async () => {
    await monta({ certificati: [], cliente: { cert_scadenza: null, cert_tipo: null } })
    expect(testo()).toContain('Nessun certificato registrato')
    await clic(q('btn-azioni-certificato'))
    expect(voci()).toEqual(['Aggiungi'])
    await voce('Aggiungi')
    expect(finestra()!.textContent).toContain('Aggiungi certificato medico')
  })

  it('«Rimuovi» chiede conferma, chiama l’API una volta e passa a «Mancante»', async () => {
    await monta()
    await clic(q('btn-azioni-certificato'))
    await voce('Rimuovi')
    expect(finestra()!.textContent).toContain(
      'Il certificato agonistico (scadenza 20/05/2999) verrà rimosso e il cliente risulterà senza certificato medico.',
    )
    expect(api.certificati.rimuovi).not.toHaveBeenCalled()
    await conferma('Rimuovi')
    expect(api.certificati.rimuovi).toHaveBeenCalledTimes(1)
    expect(api.certificati.rimuovi).toHaveBeenCalledWith(7)
    expect(finestra()).toBeNull()
    expect(q('riepilogo-cliente')!.textContent).toContain('Mancante')
    expect(testo()).toContain('Nessun certificato registrato')
    expect(onClienteUpdated).toHaveBeenCalled()
  })

  it('se la rimozione fallisce compare l’errore e il certificato resta', async () => {
    await monta()
    api.certificati.rimuovi.mockRejectedValueOnce(new Error('boom'))
    await clic(q('btn-azioni-certificato'))
    await voce('Rimuovi')
    await conferma('Rimuovi')
    expect(finestra()!.querySelector('[role="alert"]')).not.toBeNull()
    expect(testo()).toContain('Scade il 20/05/2999')
    expect(q('riepilogo-cliente')!.textContent).toContain('Valido')
    expect(onClienteUpdated).not.toHaveBeenCalled()
  })

  // ── Anonimizzato ──────────────────────────────────────────────────────────

  it('un cliente anonimizzato non ha azioni, tranne aprire il PDF', async () => {
    await monta({ cliente: { stato: 'anonimizzato' } })
    for (const id of ['btn-nuova-ricevuta', 'btn-altre-azioni', 'btn-azioni-certificato', 'btn-nuova-iscrizione',
      'btn-azioni-iscrizione', 'btn-nuovo-abbonamento', 'btn-azioni-abbonamento', 'riepilogo-cliente']) {
      expect(q(id), id).toBeNull()
    }
    expect(pulsante('Modifica')).toBeUndefined()
    expect(testo()).toContain('***')
    expect(testo()).not.toContain('mario@example.it')
    await clic(q('btn-azioni-ricevuta'))
    expect(voci()).not.toContain('Annulla ricevuta')
    expect(q('btn-scarica-pdf')).not.toBeNull()
  })

  // ── Abbonamenti e iscrizione ──────────────────────────────────────────────

  it('oltre l’iscrizione: avviso scritto sotto la voce, azioni ancora disponibili', async () => {
    await monta()
    const lista = q('lista-abbonamenti')!
    expect(lista.textContent).toContain(
      '10 ingressi scade il 14/12/2999, dopo la fine dell’iscrizione (31/08/2999). Puoi lasciarlo così o rinnovare l’iscrizione.',
    )
    await clic(q('btn-azioni-abbonamento'))
    expect(voci()).toEqual(['Segna pagato', 'Modifica date', 'Invalida'])
  })

  it('senza iscrizione attiva «Assegna abbonamento» non assegna e lo spiega', async () => {
    await monta({ iscrizione: null, abbonamenti: [] })
    const bottone = q('btn-nuovo-abbonamento')!
    expect(bottone.getAttribute('aria-disabled')).toBe('true')
    await clic(bottone)
    expect(finestra()).toBeNull()
    expect(q('errore-no-iscrizione')!.textContent).toContain('Assegna prima')
    expect(bottone.getAttribute('aria-describedby')).toBe(q('errore-no-iscrizione')!.id)
  })

  it('senza iscrizione attiva c’è «Assegna iscrizione», che apre la finestra', async () => {
    await monta({ iscrizione: null, abbonamenti: [] })
    expect(q('btn-nuova-iscrizione')!.textContent).toBe('Assegna iscrizione')
    await clic(q('btn-nuova-iscrizione'))
    expect(finestra()).not.toBeNull()
  })

  it('con l’iscrizione attiva c’è «Rinnova» e il distintivo «Attiva»', async () => {
    await monta()
    expect(q('badge-iscrizione-attiva')!.textContent).toBe('Attiva')
    await clic(q('btn-nuova-iscrizione'))
    expect(finestra()!.textContent).toContain('Rinnova iscrizione')
  })

  it('il rinnovo avvisa se l’iscrizione attuale non è pagata', async () => {
    await monta({ iscrizione: { ...ISC, stato_pagamento: 'da_incassare' } })
    await clic(q('btn-nuova-iscrizione'))
    expect(finestra()!.textContent!.replace(/\u00a0/g, ' ')).toContain(
      'L’iscrizione attuale non è pagata: 50,00 € restano da incassare anche dopo il rinnovo.',
    )
  })

  it('il rinnovo di un’iscrizione pagata non avvisa', async () => {
    await monta()
    await clic(q('btn-nuova-iscrizione'))
    expect(finestra()!.textContent).not.toContain('non è pagata')
  })

  it('il menu dell’iscrizione segna il pagamento e invalida dopo conferma', async () => {
    await monta()
    await clic(q('btn-azioni-iscrizione'))
    await voce('Segna da incassare')
    expect(api.iscrizioni.setPagamento).toHaveBeenCalledWith({ id: 1, stato: 'da_incassare' })
    await clic(q('btn-azioni-iscrizione'))
    await voce('Invalida')
    expect(api.iscrizioni.invalida).not.toHaveBeenCalled()
    await conferma('Invalida')
    expect(api.iscrizioni.invalida).toHaveBeenCalledWith(1)
  })

  it('«Modifica date» dell’iscrizione apre i campi e salva', async () => {
    await monta()
    api.iscrizioni.updateDate.mockResolvedValue({ ...ISC, data_scadenza: '2999-09-30' })
    await clic(q('btn-azioni-iscrizione'))
    await voce('Modifica date')
    expect(container.querySelector<HTMLInputElement>('#iscr-data-scadenza')!.value).toBe('2999-08-31')
    await clic(pulsante('Salva', q('tab-iscrizioni')!))
    expect(api.iscrizioni.updateDate).toHaveBeenCalledWith(1, '2026-09-01', '2999-08-31')
    expect(testo()).toContain('30/09/2999')
  })

  it('il menu dell’abbonamento segna il pagamento, modifica le date e invalida', async () => {
    await monta()
    await clic(q('btn-azioni-abbonamento'))
    await voce('Segna pagato')
    expect(api.abbonamenti.setPagamento).toHaveBeenCalledWith({ id: 11, stato: 'pagato' })
    await clic(q('btn-azioni-abbonamento'))
    await voce('Modifica date')
    expect(finestra()!.querySelector<HTMLInputElement>('#abb-data-scadenza')!.value).toBe('2999-12-14')
    await conferma('Annulla')
    await clic(q('btn-azioni-abbonamento'))
    await voce('Invalida')
    await conferma('Invalida')
    expect(api.abbonamenti.invalida).toHaveBeenCalledWith(11)
  })

  it('un’azione fallita mostra l’errore, che si può chiudere', async () => {
    await monta()
    api.abbonamenti.setPagamento.mockRejectedValueOnce(new Error('boom'))
    await clic(q('btn-azioni-abbonamento'))
    await voce('Segna pagato')
    expect(container.querySelector('[role="alert"]')!.textContent).toContain('Si è verificato un errore')
    await clic(pulsante('Chiudi'))
    expect(container.querySelector('[role="alert"]')).toBeNull()
  })

  it('gli storici contano solo le voci non in corso', async () => {
    await monta({ abbonamenti: [abbonamento(11, 1, '2999-01-01'), abbonamento(12, 2, '2026-01-31', 'pagato', 'scaduto')] })
    const isc = pulsante('Mostra storico (1)', q('tab-iscrizioni')!)
    await clic(isc)
    expect(q('tab-iscrizioni')!.textContent).toContain('31/08/2026')
    await clic(pulsante('Mostra storico (1)', q('tab-abbonamenti')!))
    expect(q('tab-abbonamenti')!.textContent).toContain('31/01/2026')
    expect(q('tab-abbonamenti')!.textContent).toContain('Scaduto')
    expect(pulsante('Nascondi storico (1)', q('tab-abbonamenti')!)!.getAttribute('aria-expanded')).toBe('true')
  })

  // ── Voci scadute e «Da incassare» ─────────────────────────────────────────

  const SCADUTO = abbonamento(12, 2, '2026-12-31', 'da_incassare', 'scaduto')
  const apriStorico = async (sezione: string): Promise<void> =>
    clic(Array.from(q(sezione)!.querySelectorAll('button')).find((b) => b.textContent!.startsWith('Mostra storico')))

  it('un abbonamento scaduto si segna pagato dallo storico, che resta aperto', async () => {
    await monta({ abbonamenti: [SCADUTO] })
    await apriStorico('tab-abbonamenti')
    expect(q('tab-abbonamenti')!.textContent).toContain('ScadutoDa incassare')
    const menu = q('btn-azioni-storico')!
    expect(menu.getAttribute('aria-label')).toBe('Azioni: Sala pesi, dal 01/12/2026')
    await clic(menu)
    expect(voci()).toEqual(['Segna pagato'])
    api.abbonamenti.list.mockResolvedValue([{ ...SCADUTO, stato_pagamento: 'pagato' }])
    await voce('Segna pagato')
    expect(api.abbonamenti.setPagamento).toHaveBeenCalledWith({ id: 12, stato: 'pagato' })
    expect(q('tab-abbonamenti')!.textContent).toContain('ScadutoPagato')
    expect(q('riepilogo-cliente')!.textContent).toContain('Tutto saldato')
    expect(document.activeElement).toBe(q('btn-azioni-storico'))
  })

  it('anche un’iscrizione scaduta: pagamento, e ricevuta solo se non c’è già', async () => {
    await monta({ libere: [{ tipo: 'iscrizione', riferimentoId: 2 }] })
    await apriStorico('tab-iscrizioni')
    await clic(q('btn-azioni-storico'))
    expect(voci()).toEqual(['Segna da incassare', 'Emetti ricevuta'])
    await voce('Segna da incassare')
    expect(api.iscrizioni.setPagamento).toHaveBeenCalledWith({ id: 2, stato: 'da_incassare' })
  })

  it('nello storico una voce invalidata, o di un anonimizzato, non ha azioni', async () => {
    await monta({ abbonamenti: [abbonamento(12, 2, '2026-12-31', 'da_incassare', 'invalidato')] })
    await apriStorico('tab-abbonamenti')
    expect(q('tab-abbonamenti')!.textContent).toContain('Invalidato')
    expect(q('tab-abbonamenti')!.textContent).not.toContain('Da incassare')
    expect(q('btn-azioni-storico')).toBeNull()
    act(() => root.unmount())
    root = createRoot(container)
    await monta({ cliente: { stato: 'anonimizzato' }, abbonamenti: [SCADUTO] })
    await apriStorico('tab-abbonamenti')
    expect(q('btn-azioni-storico')).toBeNull()
  })

  it('«Vedi quali» elenca anche le voci scadute; si segnano pagate e si può annullare', async () => {
    const attivo = { ...abbonamento(11, 1, '2999-02-01', 'da_incassare'), data_inizio: '2026-12-15' }
    await monta({ abbonamenti: [attivo, SCADUTO] })
    expect(q('riepilogo-cliente')!.textContent).toContain('2 voci · Vedi quali')
    await clic(q('btn-vedi-voci'))
    const righe = (): string[] => Array.from(finestra()!.querySelectorAll('tbody tr')).map((r) => r.textContent!.replace(/\s/g, ' '))
    expect(finestra()!.textContent!.replace(/\s/g, ' ')).toContain('2 voci non pagate, per un totale di 160,00 €.')
    expect(righe()).toEqual([
      'Sala pesi01/12/2026 – 31/12/2026Scaduto80,00 €Segna pagato',
      '10 ingressi15/12/2026 – 01/02/2999Attivo80,00 €Segna pagato',
    ])
    api.abbonamenti.list.mockResolvedValue([attivo, { ...SCADUTO, stato_pagamento: 'pagato' }])
    await clic(pulsante('Segna pagato: Sala pesi, dal 01/12/2026'))
    expect(api.abbonamenti.setPagamento).toHaveBeenLastCalledWith({ id: 12, stato: 'pagato' })
    expect(righe()).toHaveLength(1)
    expect(finestra()!.textContent).toContain('Pagamento registrato: Sala pesi')
    api.abbonamenti.list.mockResolvedValue([attivo, SCADUTO])
    await clic(pulsante('Annulla', finestra()!))
    expect(api.abbonamenti.setPagamento).toHaveBeenLastCalledWith({ id: 12, stato: 'da_incassare' })
    expect(righe()).toHaveLength(2)
    expect(finestra()!.textContent).not.toContain('Pagamento registrato')
  })

  it('pagata l’ultima voce la finestra dice «Tutto saldato»; un errore si vede lì', async () => {
    await monta({ abbonamenti: [SCADUTO] })
    await clic(q('btn-vedi-voci'))
    api.abbonamenti.setPagamento.mockRejectedValueOnce(new Error('boom'))
    await clic(pulsante('Segna pagato', finestra()!) ?? finestra()!.querySelector('tbody button'))
    expect(finestra()!.querySelector('[role="alert"]')).not.toBeNull()
    expect(finestra()!.textContent).not.toContain('Pagamento registrato')
    api.abbonamenti.list.mockResolvedValue([{ ...SCADUTO, stato_pagamento: 'pagato' }])
    await clic(finestra()!.querySelector('tbody button'))
    expect(finestra()!.querySelector('[role="alert"]')).toBeNull()
    expect(finestra()!.textContent).toContain('Tutto saldato: non ci sono voci da incassare.')
  })

  it('sotto gli abbonamenti attivi: «scade il» con uno, «Nessuno» senza', async () => {
    await monta({ abbonamenti: [abbonamento(11, 1, '2999-12-14')] })
    expect(q('riepilogo-abbonamenti')!.textContent).toBe('Abbonamenti attivi1scade il 14/12/2999')
    act(() => root.unmount())
    root = createRoot(container)
    await monta({ abbonamenti: [SCADUTO] })
    expect(q('riepilogo-abbonamenti')!.textContent).toBe('Abbonamenti attivi0Nessuno')
  })

  // ── Riepilogo, ricevute, testata ──────────────────────────────────────────

  it('il riepilogo dice quanto incassare, iscrizione, certificato e abbonamenti', async () => {
    await monta({ abbonamenti: [abbonamento(11, 1, '2999-02-01', 'da_incassare'), abbonamento(12, 2, '2999-01-01')] })
    const r = q('riepilogo-cliente')!.textContent!.replace(/\s/g, ' ')
    expect(r).toContain('Da incassare80,00 €10 ingressi · Vedi')
    expect(r).toContain('IscrizioneAttivafino al 31/08/2999')
    expect(r).toContain('Certificato medicoValidofino al 20/05/2999')
    expect(r).toContain('Abbonamenti attivi2il primo scade il 01/01/2999')
  })

  it('la ricevuta si visualizza e si annulla dopo conferma', async () => {
    await monta()
    expect(q('numero-ricevuta')!.textContent).toBe('2026-87')
    expect(q('ricevuta-id')!.getAttribute('data-id')).toBe('31')
    await clic(q('btn-azioni-ricevuta'))
    await clic(q('btn-scarica-pdf'))
    expect(api.pdf.genera).toHaveBeenCalledWith({ ricevutaId: 31 })
    await clic(q('btn-azioni-ricevuta'))
    await voce('Annulla ricevuta')
    await conferma('Annulla ricevuta')
    expect(api.ricevute.annulla).toHaveBeenCalledWith(31)
    expect(q('tab-ricevute')!.textContent).toContain('Annullata')
  })

  it('«Scarica PDF» salva il file col numero della ricevuta', async () => {
    await monta()
    const scaricati: string[] = []
    const clicOriginale = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement): void {
      scaricati.push(this.download)
    }
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    await clic(q('btn-azioni-ricevuta'))
    await voce('Scarica PDF')
    HTMLAnchorElement.prototype.click = clicOriginale
    expect(scaricati).toEqual(['ricevuta-2026-87.pdf'])
  })

  it('un PDF che non si genera lo dice sulla riga', async () => {
    await monta()
    api.pdf.genera.mockRejectedValueOnce(new Error('boom'))
    await clic(q('btn-azioni-ricevuta'))
    await clic(q('btn-scarica-pdf'))
    expect(q('ricevuta-id')!.querySelector('[role="alert"]')).not.toBeNull()
  })

  const libera = (tipo: 'iscrizione' | 'abbonamento', riferimentoId: number) => ({
    tipo, riferimentoId, descrizione: `${tipo} ${riferimentoId}`, dataInizio: '2026-12-01',
    dataFine: '2999-12-14', prezzo: 80, stato_pagamento: 'da_incassare',
  })
  const LIBERE = [libera('iscrizione', 1), libera('abbonamento', 11), libera('abbonamento', 12)]
  const spunte = (): boolean[] =>
    Array.from(finestra()!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).map((c) => c.checked)

  it('«Emetti ricevuta» sulla riga compare solo per le voci senza ricevuta', async () => {
    await monta({ libere: [libera('abbonamento', 11)] })
    await clic(q('btn-azioni-iscrizione'))
    expect(voci()).not.toContain('Emetti ricevuta')
    await clic(q('btn-azioni-iscrizione'))
    await clic(q('btn-azioni-abbonamento'))
    expect(voci()).toContain('Emetti ricevuta')
  })

  it('dalla riga è spuntata solo quella voce, le altre sono elencate senza spunta', async () => {
    await monta({ libere: LIBERE })
    await clic(q('btn-azioni-abbonamento'))
    await voce('Emetti ricevuta')
    expect(spunte()).toEqual([false, true, false])
  })

  it('dal pulsante in testata restano spuntate tutte le voci in corso', async () => {
    await monta({ libere: LIBERE })
    await clic(q('btn-nuova-ricevuta'))
    expect(spunte()).toEqual([true, true, true])
    // Le voci arrivano dopo l'apertura: il focus va comunque al primo campo
    expect(document.activeElement).toBe(finestra()!.querySelector('input[type="checkbox"]'))
  })

  it('chiusa con Esc dopo l’emissione, ricevute e menu di riga si aggiornano', async () => {
    await monta({ libere: LIBERE, ricevute: [] })
    await clic(q('btn-azioni-abbonamento'))
    await voce('Emetti ricevuta')
    await clic(q('btn-emetti-ricevuta'))
    expect(api.ricevute.crea).toHaveBeenCalledTimes(1)
    api.ricevute.list.mockResolvedValue([{ ...RICEVUTA, id: 32, numero: 88 }])
    api.ricevute.vociPagabili.mockResolvedValue([])
    // Chiusura della finestra (non il pulsante del form): qui da tastiera
    await act(async () => void document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
    expect(finestra()).toBeNull()
    expect(q('numero-ricevuta')!.textContent).toBe('2026-88')
    await clic(q('btn-azioni-abbonamento'))
    expect(voci()).not.toContain('Emetti ricevuta')
  })

  it('dopo l’emissione Esc e «Chiudi» chiudono senza chiedere di scartare', async () => {
    for (const chiudi of ['Esc', 'Chiudi']) {
      await monta({ libere: LIBERE })
      await clic(q('btn-nuova-ricevuta'))
      // Una voce tolta a mano: prima dell'emissione ci sono modifiche da scartare
      await clic(q('check-voce-iscrizione'))
      await clic(q('btn-emetti-ricevuta'))
      if (chiudi === 'Chiudi') await clic(q('btn-chiudi-ricevuta'))
      else await act(async () => void document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
      expect(document.querySelector('[role="alertdialog"]'), chiudi).toBeNull()
      expect(finestra(), chiudi).toBeNull()
      act(() => root.unmount())
      root = createRoot(container)
    }
  })

  it('«Vedi tutte» apre le ricevute di questo cliente', async () => {
    await monta()
    await clic(pulsante('Vedi tutte le ricevute', q('tab-ricevute')!))
    expect(onVediRicevute).toHaveBeenCalledWith(expect.objectContaining({ id: 7, cognome: 'Rossi' }))
  })

  it('«Vedi tutte» manca senza ricevute e per un cliente anonimizzato', async () => {
    await monta({ ricevute: [] })
    expect(pulsante('Vedi tutte le ricevute')).toBeUndefined()
    act(() => root.unmount())
    root = createRoot(container)
    await monta({ cliente: { stato: 'anonimizzato' } })
    expect(pulsante('Vedi tutte le ricevute')).toBeUndefined()
  })

  it('per un cliente anonimizzato l’avviso non propone di rinnovare', async () => {
    await monta({ cliente: { stato: 'anonimizzato' } })
    const lista = q('lista-abbonamenti')!.textContent!
    expect(lista).toContain('dopo la fine dell’iscrizione (31/08/2999).')
    expect(lista).not.toContain('rinnovare')
  })

  it('«Minorenne» si vede nel riepilogo, «Anonimizzato» accanto al nome', async () => {
    await monta({ cliente: { data_nascita: '2020-01-01' } })
    expect(q('riepilogo-cliente')!.textContent).toContain('Minorenne')
    act(() => root.unmount())
    root = createRoot(container)
    await monta({ cliente: { stato: 'anonimizzato' } })
    expect(container.querySelector('h2')!.textContent).toContain('Anonimizzato')
  })

  it('un nome lungo è scritto per intero, più piccolo', async () => {
    await monta({ cliente: { cognome: 'Alessandrini Della Valle-Montecristo', nome: 'Massimiliano Ferdinando' } })
    const nome = container.querySelector('h2 span span')!
    expect(nome.textContent).toBe('Alessandrini Della Valle-Montecristo Massimiliano Ferdinando')
    expect(nome.className).toContain('text-sm')
    expect(nome.className).not.toMatch(/truncate|line-clamp/)
  })

  it('la testata porta indietro, modifica, emette e anonimizza', async () => {
    await monta()
    expect(container.querySelector('h2')!.textContent).toBe('Rossi Mario')
    await clic(pulsante('Clienti'))
    expect(onBack).toHaveBeenCalled()
    await clic(pulsante('Modifica'))
    expect(finestra()!.textContent).toContain('Modifica cliente')
    await clic(pulsante('Annulla', finestra()!))
    await clic(q('btn-nuova-ricevuta'))
    expect(finestra()).not.toBeNull()
    await clic(pulsante('Chiudi senza emettere', finestra()!))
    await clic(q('btn-altre-azioni'))
    expect(voci()).toEqual(['Assegna abbonamento', 'Anonimizza'])
    await voce('Anonimizza')
    await conferma('Anonimizza')
    expect(api.clienti.anonimizza).toHaveBeenCalledWith(7)
  })

  it('minorenne: tutore da collegare, oppure collegato e apribile', async () => {
    await monta({ cliente: { data_nascita: '2020-01-01' } })
    expect(testo()).toContain('Minorenne')
    await clic(q('btn-collega-tutore'))
    expect(finestra()!.textContent).toContain('Modifica cliente')
    act(() => root.unmount())
    root = createRoot(container)
    await monta({ cliente: { data_nascita: '2020-01-01', tutore_id: 3, tutore_nome: 'Anna', tutore_cognome: 'Rossi', tutore_cf: 'X' } })
    await clic(q('link-tutore'))
    expect(onOpenCliente).toHaveBeenCalledWith(3)
  })

  it('«Tutore legale di» apre il tutelato; dati, tessera e note restano in anagrafica', async () => {
    await monta({ tutelati: [{ ...CLIENTE, id: 9, nome: 'Elisa', data_nascita: '2014-01-01' }] })
    await clic(q('tutelato-9'))
    expect(onOpenCliente).toHaveBeenCalledWith(9)
    for (const atteso of ['0142', 'RSSMRA85M01H501Q', 'Maschile', 'mario@example.it', '+39 333', 'Via Roma', 'Chiamare dopo le 18.', 'Cliente dal 10/01/2026']) {
      expect(testo()).toContain(atteso)
    }
  })

  it('errore di caricamento: messaggio e ritorno all’elenco', async () => {
    api = creaApi({})
    api.clienti.get.mockRejectedValue(new Error('boom'))
    ;(window as unknown as { api: unknown }).api = api
    await act(async () => {
      root.render(React.createElement(ClientDetail, { clienteId: 7, onBack, onClienteUpdated, onOpenCliente, onVediRicevute }))
    })
    expect(testo()).toContain('Errore durante il caricamento del cliente.')
    await clic(pulsante('Clienti'))
    expect(onBack).toHaveBeenCalled()
  })
})
