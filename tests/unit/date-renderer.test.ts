import { describe, it, expect, vi, afterEach } from 'vitest'
import { aggiungiMesiIso, isoLocale, oggiIso } from '../../src/renderer/src/utils/date'

describe('utils/date (renderer)', () => {
  afterEach(() => vi.useRealTimers())

  it('isoLocale usa la data locale, non quella UTC', () => {
    // 1° gennaio, 00:30 ora locale: in UTC (Italia) sarebbe ancora il 31 dicembre
    expect(isoLocale(new Date(2027, 0, 1, 0, 30))).toBe('2027-01-01')
  })

  it('oggiIso restituisce il giorno locale corrente', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2027, 0, 1, 0, 30))
    expect(oggiIso()).toBe('2027-01-01')
  })

  it('aggiungiMesiIso non perde un giorno attraversando il cambio dell\'ora legale', () => {
    expect(aggiungiMesiIso('2026-01-15', 6)).toBe('2026-07-15')
    expect(aggiungiMesiIso('2026-07-15', 6)).toBe('2027-01-15')
  })

  it('aggiungiMesiIso segue la regola di fine mese di Date#setMonth', () => {
    expect(aggiungiMesiIso('2026-01-31', 1)).toBe('2026-03-03')
    expect(aggiungiMesiIso('', 1)).toBe('')
  })
})
