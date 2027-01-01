/**
 * Rinnovo di un'iscrizione in corso: l'importo della vecchia iscrizione non deve sparire
 * dai conti (da incassare, incassato, voci fatturabili).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import Database from 'better-sqlite3-multiple-ciphers'

vi.mock('electron-log', () => ({
  default: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() }
}))

let _testDb: Database.Database | null = null
vi.mock('../../src/main/db/database', () => ({
  getDatabase: () => {
    if (!_testDb) throw new Error('Test DB non inizializzato')
    return _testDb
  }
}))

import { runMigrations } from '../../src/main/db/migrations'
import {
  assegnaIscrizione,
  invalidaIscrizione,
  listIscrizioni,
  rinnovaIscrizione
} from '../../src/main/db/memberships-repository'
import {
  getClientiInScadenza,
  getIncassiPeriodo,
  getIndicatori,
  getVociDaIncassare
} from '../../src/main/db/dashboard-repository'
import { getVociPagabili } from '../../src/main/db/receipts-repository'
import { totaleDaIncassare } from '../../src/renderer/src/utils/dominio'

let clienteId: number
let tipoId: number

/** Data locale a `giorni` da oggi, in formato ISO. */
function tra(giorni: number): string {
  const d = new Date()
  d.setDate(d.getDate() + giorni)
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}

function iscrizione(stato_pagamento: 'pagato' | 'da_incassare', prezzo: number, inizio: string, fine: string) {
  return {
    cliente_id: clienteId,
    tipo_iscrizione_id: tipoId,
    data_inizio: inizio,
    data_scadenza: fine,
    prezzo,
    stato_pagamento
  }
}

beforeEach(() => {
  _testDb = new Database(':memory:')
  _testDb.pragma('foreign_keys = ON')
  runMigrations(_testDb)
  clienteId = _testDb
    .prepare(`INSERT INTO clienti (nome, cognome, codice_fiscale) VALUES ('Mario', 'Rossi', 'RSSMRA85T10H501Z')`)
    .run().lastInsertRowid as number
  tipoId = _testDb
    .prepare(`INSERT INTO tipi_iscrizione (nome, durata_mesi, prezzo_default) VALUES ('Annuale', 12, 30)`)
    .run().lastInsertRowid as number
})

afterEach(() => {
  _testDb?.close()
  _testDb = null
})

describe('rinnovo di un’iscrizione in corso non pagata', () => {
  it('l’importo resta da incassare nella scheda e nella dashboard', () => {
    const vecchia = assegnaIscrizione(iscrizione('da_incassare', 30, tra(-355), tra(10)))
    rinnovaIscrizione(vecchia.id, iscrizione('pagato', 35, tra(0), tra(365)))

    expect.soft(totaleDaIncassare(listIscrizioni(clienteId))).toBe(30)
    expect.soft(getIndicatori(tra(0), 30, 30, 30, tra(0), tra(0)).incassi_da_incassare).toBe(30)
    expect.soft(getVociDaIncassare().map((v) => v.voce_id)).toEqual([vecchia.id])
  })

  it('la vecchia iscrizione resta fatturabile', () => {
    const vecchia = assegnaIscrizione(iscrizione('da_incassare', 30, tra(-355), tra(10)))
    const nuova = rinnovaIscrizione(vecchia.id, iscrizione('pagato', 35, tra(0), tra(365)))

    expect(getVociPagabili(clienteId).map((v) => v.riferimentoId)).toEqual([vecchia.id, nuova.id])
  })
})

describe('rinnovo di un’iscrizione in corso già pagata', () => {
  it('l’incasso registrato resta nell’incassato del periodo', () => {
    const vecchia = assegnaIscrizione(iscrizione('pagato', 30, tra(-355), tra(10)))
    expect(getIncassiPeriodo({ dal: tra(0), al: tra(0) }).incassato).toBe(30)
    rinnovaIscrizione(vecchia.id, iscrizione('pagato', 35, tra(0), tra(365)))

    expect(getIncassiPeriodo({ dal: tra(0), al: tra(0) }).incassato).toBe(65)
  })
})

describe('effetti collaterali del rinnovo', () => {
  it('la vecchia iscrizione non compare più tra quelle in scadenza', () => {
    const vecchia = assegnaIscrizione(iscrizione('da_incassare', 30, tra(-355), tra(10)))
    expect(getClientiInScadenza(tra(0), 30, 30, 30)).toHaveLength(1)
    rinnovaIscrizione(vecchia.id, iscrizione('pagato', 35, tra(0), tra(365)))

    expect(getClientiInScadenza(tra(0), 30, 30, 30)).toEqual([])
    const indicatori = getIndicatori(tra(0), 30, 30, 30, tra(0), tra(0))
    expect(indicatori.iscrizioni_in_scadenza).toBe(0)
    expect(indicatori.da_rinnovare).toBe(0)
  })

  it('un’iscrizione invalidata a mano continua a non essere dovuta', () => {
    const isc = assegnaIscrizione(iscrizione('da_incassare', 30, tra(-355), tra(10)))
    invalidaIscrizione(isc.id)

    expect(totaleDaIncassare(listIscrizioni(clienteId))).toBe(0)
    expect(getVociDaIncassare()).toEqual([])
    expect(getVociPagabili(clienteId)).toEqual([])
  })
})
