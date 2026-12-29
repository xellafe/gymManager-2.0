import { describe, it, expect } from 'vitest'
import {
  calcolaIntestatario,
  decodeCFBasic,
  isFormatoCFValido,
  indirizzoIntestatarioCompleto,
  minoreSenzaTutore
} from '../../src/renderer/src/utils/dominio'
import type { ClienteRow } from '../../src/types/shared'

function baseCliente(over: Partial<ClienteRow> = {}): ClienteRow {
  return {
    id: 1,
    numero_tessera: null,
    nome: 'Mario',
    cognome: 'Rossi',
    codice_fiscale: 'RSSMRA85T10H501Z',
    data_nascita: '1985-12-10',
    sesso: 'M',
    comune_nascita: null,
    via: 'Via Roma',
    civico: '1',
    citta: 'Milano',
    provincia: 'MI',
    cap: '20100',
    email: null,
    telefono: null,
    note: null,
    tutore_id: null,
    tutore_nome: null,
    tutore_cognome: null,
    tutore_cf: null,
    tutore_via: null,
    tutore_civico: null,
    tutore_citta: null,
    tutore_provincia: null,
    tutore_cap: null,
    stato: 'attivo',
    data_inserimento: '2024-01-01',
    data_modifica: '2024-01-01',
    ...over
  } as ClienteRow
}

describe('calcolaIntestatario', () => {
  it('per un maggiorenne usa i dati del cliente', () => {
    const i = calcolaIntestatario(baseCliente())
    expect(i.isTutore).toBe(false)
    expect(i.cf).toBe('RSSMRA85T10H501Z')
    expect(i.assistitoCf).toBeNull()
  })

  it('per un minorenne con tutore usa il tutore e valorizza assistitoCf', () => {
    const i = calcolaIntestatario(
      baseCliente({
        data_nascita: '2015-01-01',
        tutore_id: 99,
        tutore_nome: 'Anna',
        tutore_cognome: 'Verdi',
        tutore_cf: 'VRDNNA80A41F205X'
      })
    )
    expect(i.isTutore).toBe(true)
    expect(i.nome).toBe('Anna')
    expect(i.cf).toBe('VRDNNA80A41F205X')
    expect(i.assistitoCf).toBe('RSSMRA85T10H501Z')
  })

  it('per un maggiorenne con dati tutore ignora il tutore', () => {
    const i = calcolaIntestatario(
      baseCliente({ tutore_cf: 'VRDNNA80A41F205X', tutore_nome: 'Anna', tutore_cognome: 'Verdi' })
    )
    expect(i.isTutore).toBe(false)
    expect(i.cf).toBe('RSSMRA85T10H501Z')
  })

  it('B7: minore con tutore_id valorizzato → intestatario = tutore, assistitoCf = CF cliente', () => {
    const i = calcolaIntestatario(
      baseCliente({
        data_nascita: '2015-01-01',
        tutore_id: 99,
        tutore_nome: 'Anna',
        tutore_cognome: 'Verdi',
        tutore_cf: 'VRDNNA80A41F205X'
      })
    )
    expect(i.isTutore).toBe(true)
    expect(i.cf).toBe('VRDNNA80A41F205X')
    expect(i.assistitoCf).toBe('RSSMRA85T10H501Z')
  })

  it('B7: minore con tutore_id null → intestatario = cliente (isTutore false)', () => {
    const i = calcolaIntestatario(
      baseCliente({
        data_nascita: '2015-01-01',
        tutore_id: null,
        // campi tutore derivati assenti perché non c'è FK
      })
    )
    expect(i.isTutore).toBe(false)
    expect(i.cf).toBe('RSSMRA85T10H501Z')
    expect(i.assistitoCf).toBeNull()
  })
})

describe('minoreSenzaTutore', () => {
  it('true per un minore con tutore_id null', () => {
    expect(minoreSenzaTutore(baseCliente({ data_nascita: '2015-01-01', tutore_id: null }))).toBe(true)
  })

  it('false per un minore con tutore_id valorizzato', () => {
    expect(minoreSenzaTutore(baseCliente({ data_nascita: '2015-01-01', tutore_id: 99 }))).toBe(false)
  })

  it('false per un maggiorenne con tutore_id null', () => {
    expect(minoreSenzaTutore(baseCliente({ data_nascita: '1985-12-10', tutore_id: null }))).toBe(false)
  })
})

describe('indirizzoIntestatarioCompleto', () => {
  it('true se via+città+cap del cliente sono presenti (maggiorenne)', () => {
    expect(indirizzoIntestatarioCompleto(baseCliente())).toBe(true)
  })

  it('false se manca il cap', () => {
    expect(indirizzoIntestatarioCompleto(baseCliente({ cap: null }))).toBe(false)
  })

  it("per un minore con tutore controlla l'indirizzo del tutore", () => {
    const minore = baseCliente({
      data_nascita: '2015-01-01',
      tutore_id: 99,
      tutore_cf: 'VRDNNA80A41F205X',
      tutore_nome: 'Anna',
      tutore_cognome: 'Verdi'
    })
    expect(indirizzoIntestatarioCompleto(minore)).toBe(false)
    minore.tutore_via = 'Via Po'
    minore.tutore_citta = 'Torino'
    minore.tutore_cap = '10100'
    expect(indirizzoIntestatarioCompleto(minore)).toBe(true)
  })
})

describe('decodeCFBasic', () => {
  const oggi = new Date(2026, 11, 29)

  it('ricava data di nascita e sesso maschile', () => {
    expect(decodeCFBasic('RSSMRA85T10H501Z', oggi)).toEqual({
      sesso: 'M', annoNascita: 1985, meseNascita: 12, giornoNascita: 10
    })
  })

  it('riconosce il sesso femminile dal giorno + 40', () => {
    expect(decodeCFBasic('RSSMRA12A41H501X', oggi)).toMatchObject({ sesso: 'F', annoNascita: 2012, giornoNascita: 1 })
  })

  it("non mette mai l'anno di nascita nel futuro", () => {
    expect(decodeCFBasic('RSSMRA28A01H501X', oggi)?.annoNascita).toBe(1928)
    expect(decodeCFBasic('RSSMRA26A01H501X', oggi)?.annoNascita).toBe(2026)
    expect(decodeCFBasic('RSSMRA27A01H501X', oggi)?.annoNascita).toBe(1927)
  })

  it('decodifica un CF omocodico riportando le cifre originali', () => {
    // 8→U, 5→R nell'anno; 1→M, 0→L nel giorno
    expect(decodeCFBasic('RSSMRAURTMLH501Z', oggi)).toEqual({
      sesso: 'M', annoNascita: 1985, meseNascita: 12, giornoNascita: 10
    })
  })

  it('non ricava dati da un CF provvisorio a 11 cifre', () => {
    expect(decodeCFBasic('06363391001', oggi)).toBeNull()
  })

  it('restituisce null per un formato non valido', () => {
    expect(decodeCFBasic('RSSMRA', oggi)).toBeNull()
    expect(decodeCFBasic('RSSMRA85Z10H501Z', oggi)).toBeNull()
  })
})

describe('isFormatoCFValido', () => {
  it('accetta il CF a 16 caratteri, anche in minuscolo', () => {
    expect(isFormatoCFValido('RSSMRA85T10H501Z')).toBe(true)
    expect(isFormatoCFValido('rssmra85t10h501z')).toBe(true)
  })

  it('accetta le lettere di omocodia nelle posizioni numeriche', () => {
    expect(isFormatoCFValido('RSSMRA85T10H50MZ')).toBe(true)
    expect(isFormatoCFValido('RSSMRAURTMLHRLMZ')).toBe(true)
  })

  it('rifiuta altre lettere nelle posizioni numeriche', () => {
    expect(isFormatoCFValido('RSSMRA85T10H50AZ')).toBe(false)
  })

  it('accetta il CF numerico provvisorio a 11 cifre', () => {
    expect(isFormatoCFValido('06363391001')).toBe(true)
  })

  it('rifiuta lunghezze e formati diversi', () => {
    expect(isFormatoCFValido('')).toBe(false)
    expect(isFormatoCFValido('0636339100')).toBe(false)
    expect(isFormatoCFValido('RSSMRA85T10H501')).toBe(false)
  })
})
