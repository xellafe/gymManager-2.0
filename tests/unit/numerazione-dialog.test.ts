// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import NumerazioneRicevute from '../../src/renderer/src/components/settings/NumerazioneRicevute'
import {
  primoAnnoLibero,
  prossimaRicevuta,
  validaNuovoAnno,
  validaUltimo
} from '../../src/renderer/src/components/settings/numerazione'
import '../../src/renderer/src/i18n'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('numerazione: calcoli', () => {
  it('la prossima ricevuta è il numero seguente, senza zeri davanti', () => {
    expect(prossimaRicevuta(2026, 118)).toBe('2026-119')
    expect(prossimaRicevuta(2027, 0)).toBe('2027-1')
  })

  it('propone il primo anno futuro non in elenco', () => {
    expect(primoAnnoLibero([2026, 2025], 2026)).toBe(2027)
    expect(primoAnnoLibero([2028, 2027, 2026], 2026)).toBe(2029)
  })

  it('l’ultimo numero è un intero da 0, mai sotto l’ultima emessa', () => {
    expect(validaUltimo(' 118 ', 118)).toEqual({ valore: 118 })
    expect(validaUltimo('117', 118)).toEqual({ errore: 'sotto_ultima' })
    expect(validaUltimo('', 0)).toEqual({ errore: 'non_valido' })
    expect(validaUltimo('1,5', 0)).toEqual({ errore: 'non_valido' })
    expect(validaUltimo('-1', 0)).toEqual({ errore: 'non_valido' })
    expect(validaUltimo('1000000', 0)).toEqual({ errore: 'non_valido' })
    expect(validaUltimo('1000005', 1000005)).toEqual({ valore: 1000005 })
  })

  it('nuovo anno: si salva l’ultimo = numero iniziale − 1', () => {
    expect(validaNuovoAnno('2027', '50', [2026])).toEqual({
      voce: { anno: 2027, ultimo_numero: 49 }
    })
    expect(validaNuovoAnno('1999', '1', [])).toEqual({ errore: 'anno' })
    expect(validaNuovoAnno('2101', '1', [])).toEqual({ errore: 'anno' })
    expect(validaNuovoAnno('2026', '1', [2026])).toEqual({ errore: 'doppio' })
    expect(validaNuovoAnno('2027', '0', [])).toEqual({ errore: 'numero' })
    expect(validaNuovoAnno('2027', '', [])).toEqual({ errore: 'numero' })
  })
})

const VOCI = [
  { anno: 2025, ultimo_numero: 96, ultimo_emesso: 96 },
  { anno: 2026, ultimo_numero: 118, ultimo_emesso: 118 }
]

describe('Impostazioni: numerazione delle ricevute', () => {
  let container: HTMLDivElement
  let root: Root
  let numerazione: ReturnType<typeof vi.fn>
  let salva: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 31, 12))
    numerazione = vi.fn().mockResolvedValue(VOCI)
    salva = vi.fn().mockImplementation(async (voci: typeof VOCI) => voci)
    ;(window as unknown as { api: unknown }).api = {
      ricevute: { numerazione, salvaNumerazione: salva }
    }
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.useRealTimers()
  })

  const q = <T extends Element = HTMLElement>(sel: string): T =>
    document.querySelector(sel) as unknown as T
  const testid = (id: string): HTMLElement => q(`[data-testid="${id}"]`)
  const finestra = (): HTMLElement | null => q('[role="dialog"]')
  const errore = (): string => q('#numerazione-errore').textContent ?? ''
  const campo = (anno: number): HTMLInputElement =>
    q(`[data-testid="numerazione-anno-${anno}"] input`)
  const prossima = (anno: number): string =>
    q(`[data-testid="numerazione-anno-${anno}"] [data-testid="numerazione-prossima"]`)
      .textContent ?? ''
  const anni = (): string[] =>
    [...document.querySelectorAll('[data-testid^="numerazione-anno-"]')].map((r) =>
      r.getAttribute('data-testid')!.slice(-4)
    )
  const clic = (e: HTMLElement): Promise<void> => act(async () => e.click())

  async function scrivi(input: HTMLInputElement, valore: string): Promise<void> {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      setter.call(input, valore)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }

  async function monta(apri = true): Promise<void> {
    await act(async () => root.render(React.createElement(NumerazioneRicevute)))
    if (apri) await clic(testid('btn-numerazione-modifica'))
  }

  async function aggiungi(anno: string | null, iniziale: string): Promise<void> {
    if (anno !== null) await scrivi(q('#numerazione-nuovo-anno'), anno)
    await scrivi(q('#numerazione-nuovo-numero'), iniziale)
    await clic(testid('btn-numerazione-aggiungi'))
  }

  it('mostra l’ultimo numero dell’anno in corso e la prossima ricevuta', async () => {
    await monta(false)
    expect(testid('numerazione-ultimo').textContent).toBe('118')
    expect(container.textContent).toContain('Ultimo numero raggiunto nel 2026')
    expect(container.textContent).toContain('La prossima ricevuta sarà la 2026-119.')
    expect(container.textContent).not.toContain('Già impostato')
  })

  it('segnala gli anni futuri già impostati', async () => {
    numerazione.mockResolvedValue([{ anno: 2027, ultimo_numero: 49, ultimo_emesso: 0 }, ...VOCI])
    await monta(false)
    expect(container.textContent).toContain('Già impostato: il 2027 partirà da 2027-50.')
  })

  it('anno senza ricevute: 0, e la prossima è la numero 1', async () => {
    vi.setSystemTime(new Date(2027, 0, 1, 12))
    await monta(false)
    expect(testid('numerazione-ultimo').textContent).toBe('0')
    expect(container.textContent).toContain('La prossima ricevuta sarà la 2027-1.')
  })

  it('elenca gli anni dal più recente, con le etichette', async () => {
    numerazione.mockResolvedValue([...VOCI, { anno: 2027, ultimo_numero: 49, ultimo_emesso: 0 }])
    await monta()
    expect(anni()).toEqual(['2027', '2026', '2025'])
    expect(testid('numerazione-anno-2027').textContent).toContain('Futuro')
    expect(testid('numerazione-anno-2026').textContent).toContain('In corso')
  })

  it('la prossima ricevuta segue il numero scritto; «—» se non è ammesso', async () => {
    await monta()
    await scrivi(campo(2026), '200')
    expect(prossima(2026)).toBe('2026-201')
    await scrivi(campo(2026), '117')
    expect(prossima(2026)).toBe('—')
    await scrivi(campo(2026), 'abc')
    expect(prossima(2026)).toBe('—')
  })

  it('sotto l’ultima emessa: errore e niente salvataggio', async () => {
    await monta()
    await scrivi(campo(2026), '117')
    await clic(testid('btn-numerazione-salva'))
    expect(errore()).toBe(
      'L’ultima ricevuta emessa nel 2026 è la 118: scrivi un numero uguale o maggiore.'
    )
    expect(campo(2026).getAttribute('aria-invalid')).toBe('true')
    expect(salva).not.toHaveBeenCalled()
  })

  it('aggiunge un anno e salva l’intero elenco', async () => {
    await monta()
    expect(q<HTMLInputElement>('#numerazione-nuovo-anno').value).toBe('2027')
    await aggiungi(null, '50')
    expect(campo(2027).value).toBe('49')
    expect(prossima(2027)).toBe('2027-50')
    expect(q<HTMLInputElement>('#numerazione-nuovo-anno').value).toBe('2028')
    await clic(testid('btn-numerazione-salva'))
    expect(salva).toHaveBeenCalledWith([
      { anno: 2027, ultimo_numero: 49 },
      { anno: 2026, ultimo_numero: 118 },
      { anno: 2025, ultimo_numero: 96 }
    ])
    expect(finestra()).toBeNull()
    expect(container.textContent).toContain('il 2027 partirà da 2027-50')
  })

  it('rifiuta un anno già in elenco', async () => {
    await monta()
    await aggiungi('2025', '10')
    expect(errore()).toContain('Il 2025 è già in elenco')
    expect(anni()).toEqual(['2026', '2025'])
  })

  it('il cestino c’è solo per gli anni senza ricevute diversi da quello in corso', async () => {
    numerazione.mockResolvedValue(VOCI.slice(0, 1))
    await monta()
    await aggiungi('2027', '1')
    expect(q('[aria-label="Togli il 2025"]')).toBeNull()
    expect(q('[aria-label="Togli il 2026"]')).toBeNull()
    await clic(q('[aria-label="Togli il 2027"]'))
    expect(document.activeElement).toBe(testid('btn-numerazione-aggiungi'))
    expect(anni()).toEqual(['2026', '2025'])
  })

  it('«Annulla» chiude senza salvare', async () => {
    await monta()
    await scrivi(campo(2026), '500')
    await clic(testid('btn-numerazione-annulla'))
    expect(finestra()).toBeNull()
    expect(salva).not.toHaveBeenCalled()
  })

  it('errore dal main: mostra il numero aggiornato e la finestra resta aperta', async () => {
    salva.mockRejectedValue(
      new Error(
        "Error invoking remote method 'ricevute:salvaNumerazione': Error: NUMERAZIONE_SOTTO_ULTIMA_EMESSA:2026:119"
      )
    )
    await monta()
    await clic(testid('btn-numerazione-salva'))
    expect(errore()).toBe(
      'L’ultima ricevuta emessa nel 2026 è la 119: scrivi un numero uguale o maggiore.'
    )
    expect(finestra()).not.toBeNull()
    expect(prossima(2026)).toBe('—')
  })

  it('un anno compilato ma non aggiunto viene aggiunto da «Salva»', async () => {
    await monta()
    await scrivi(q('#numerazione-nuovo-numero'), '50')
    await clic(testid('btn-numerazione-salva'))
    expect(salva.mock.calls[0][0]).toContainEqual({ anno: 2027, ultimo_numero: 49 })
  })

  it('un anno compilato a metà ferma «Salva» con il motivo', async () => {
    await monta()
    await scrivi(q('#numerazione-nuovo-anno'), '2030')
    await clic(testid('btn-numerazione-salva'))
    expect(errore()).toContain('Scrivi il numero ricevuta iniziale')
    expect(salva).not.toHaveBeenCalled()
  })

  it.each([
    ['1999', '5', 'anno'],
    ['2026', '5', 'anno'],
    ['2027', '0', 'numero']
  ])('nuovo anno %s / %s: segna e raggiunge il campo «%s»', async (anno, iniziale, campo) => {
    await monta()
    await scrivi(q('#numerazione-nuovo-anno'), anno)
    await scrivi(q('#numerazione-nuovo-numero'), iniziale)
    await clic(testid('btn-numerazione-salva'))
    const errato = q<HTMLInputElement>(`#numerazione-nuovo-${campo}`)
    const altro = q(`#numerazione-nuovo-${campo === 'anno' ? 'numero' : 'anno'}`)
    expect(errato.getAttribute('aria-invalid')).toBe('true')
    expect(errato.getAttribute('aria-describedby')).toBe('numerazione-errore')
    expect(altro.getAttribute('aria-invalid')).toBe('false')
    expect(document.activeElement).toBe(errato)
  })

  it('«Salva» porta sulla riga da correggere', async () => {
    await monta()
    await scrivi(campo(2025), '1')
    await clic(testid('btn-numerazione-salva'))
    expect(document.activeElement).toBe(campo(2025))
  })

  it('dopo Capodanno, tornando alla finestra, mostra l’anno nuovo', async () => {
    await monta(false)
    vi.setSystemTime(new Date(2027, 0, 1, 9))
    await act(async () => {
      window.dispatchEvent(new Event('focus'))
    })
    expect(container.textContent).toContain('Ultimo numero raggiunto nel 2027')
    expect(testid('numerazione-ultimo').textContent).toBe('0')
  })

  it('riaprendo legge di nuovo i numeri', async () => {
    await monta(false)
    numerazione.mockResolvedValue([{ anno: 2026, ultimo_numero: 119, ultimo_emesso: 119 }])
    await clic(testid('btn-numerazione-modifica'))
    expect(campo(2026).value).toBe('119')
    expect(testid('numerazione-ultimo').textContent).toBe('119')
  })
})
