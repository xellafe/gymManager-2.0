import { describe, it, expect } from 'vitest'
import {
  calcolaEta,
  formatIndirizzo,
  totaleDaIncassare
} from '../../src/renderer/src/utils/dominio'
import { formatData, formatValuta } from '../../src/renderer/src/utils/formato'

describe('formato — date e importi italiani (invariante 8)', () => {
  it('formatData converte YYYY-MM-DD, con o senza orario (ISO o SQLite), in gg/mm/aaaa', () => {
    expect(formatData('2026-03-07')).toBe('07/03/2026')
    expect(formatData('2026-03-07T10:15:00')).toBe('07/03/2026')
    expect(formatData('2026-03-07 10:15:00')).toBe('07/03/2026')
  })

  it('formatData restituisce — se la data manca', () => {
    expect(formatData(null)).toBe('—')
    expect(formatData(undefined)).toBe('—')
    expect(formatData('')).toBe('—')
  })

  it('formatValuta usa il formato italiano in euro', () => {
    // Intl usa uno spazio non separabile prima del simbolo: si normalizza.
    expect(formatValuta(1234.56).replace(/\s/g, ' ')).toBe('1.234,56 €')
  })
})

describe('calcolaEta', () => {
  const oggi = new Date(2026, 11, 28) // 28/12/2026

  it('conta gli anni compiuti, considerando se il compleanno è già passato', () => {
    expect(calcolaEta('2010-12-28', oggi)).toBe(16)
    expect(calcolaEta('2010-12-29', oggi)).toBe(15)
    expect(calcolaEta('1991-01-06', oggi)).toBe(35)
  })

  it('restituisce null per data assente, non valida o futura', () => {
    expect(calcolaEta(null, oggi)).toBeNull()
    expect(calcolaEta('non-una-data', oggi)).toBeNull()
    expect(calcolaEta('2030-01-01', oggi)).toBeNull()
  })
})

describe('formatIndirizzo', () => {
  it('compone via, civico, CAP, città e provincia su una riga', () => {
    expect(
      formatIndirizzo({ via: 'Via Roma', civico: '1', cap: '00100', citta: 'Roma', provincia: 'RM' })
    ).toBe('Via Roma 1, 00100 Roma (RM)')
  })

  it('omette le parti mancanti senza lasciare separatori', () => {
    expect(formatIndirizzo({ via: null, civico: null, cap: null, citta: 'Roma', provincia: null })).toBe('Roma')
    expect(formatIndirizzo({ via: 'Via Po', civico: null, cap: null, citta: null, provincia: null })).toBe('Via Po')
  })

  it('restituisce null se non c\'è nessun dato', () => {
    expect(formatIndirizzo({ via: null, civico: null, cap: null, citta: null, provincia: null })).toBeNull()
  })
})

describe('totaleDaIncassare', () => {
  it('somma solo le voci da incassare non invalidate', () => {
    expect(
      totaleDaIncassare([
        { prezzo: 30, stato: 'attiva', stato_pagamento: 'da_incassare' },
        { prezzo: 50, stato: 'attivo', stato_pagamento: 'da_incassare' },
        { prezzo: 40, stato: 'scaduto', stato_pagamento: 'da_incassare' },
        { prezzo: 99, stato: 'attivo', stato_pagamento: 'pagato' },
        { prezzo: 20, stato: 'invalidata', stato_pagamento: 'da_incassare' },
        { prezzo: 25, stato: 'invalidato', stato_pagamento: 'da_incassare' }
      ])
    ).toBe(120)
  })

  it('è zero senza voci', () => {
    expect(totaleDaIncassare([])).toBe(0)
  })
})
