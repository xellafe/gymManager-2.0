import { describe, it, expect } from 'vitest'
import { codiceErrore, parseImporto } from '../../src/renderer/src/utils/errori'

describe('codiceErrore', () => {
  it("estrae il codice dal messaggio inoltrato dall'IPC di Electron", () => {
    const err = new Error("Error invoking remote method 'ricevute:crea': Error: TUTORE_RICHIESTO")
    expect(codiceErrore(err)).toBe('TUTORE_RICHIESTO')
  })

  it('restituisce null per un messaggio senza codice', () => {
    expect(codiceErrore(new Error('Qualcosa è andato storto'))).toBeNull()
    expect(codiceErrore(new Error('Ricevuta con id 3 non trovata'))).toBeNull()
  })
})

describe('parseImporto', () => {
  it('accetta la virgola decimale e il punto delle migliaia', () => {
    expect(parseImporto('25,50')).toBe(25.5)
    expect(parseImporto('1.234,56')).toBe(1234.56)
    expect(parseImporto('12 €')).toBe(12)
  })

  it('accetta il punto decimale', () => {
    expect(parseImporto('25.50')).toBe(25.5)
  })

  it('rifiuta testo non numerico, negativi e vuoti', () => {
    expect(parseImporto('')).toBeNaN()
    expect(parseImporto('abc')).toBeNaN()
    expect(parseImporto('-5')).toBeNaN()
  })
})
