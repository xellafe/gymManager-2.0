/**
 * Numerazione ricevute per anno (invariante 6): valori impostati, anni futuri,
 * salvataggio "tutto o niente". DB in-memory con runMigrations, getDatabase() mockato.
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

import { runMigrations, rollbackMigration } from '../../src/main/db/migrations'
import {
  annullaRicevuta,
  creaRicevuta,
  getRicevuta,
  leggiNumerazione,
  salvaNumerazione
} from '../../src/main/db/receipts-repository'
import { validaNumerazione } from '../../src/main/domain/numerazione'
import type { RicevutaConRighe } from '../../src/types/shared'

const ANNO = new Date().getFullYear()
let clienteId: number

beforeEach(() => {
  _testDb = new Database(':memory:')
  _testDb.pragma('foreign_keys = ON')
  runMigrations(_testDb)
  clienteId = _testDb
    .prepare(
      `INSERT INTO clienti (codice_fiscale, nome, cognome, stato)
       VALUES ('RSSMRA80A01H501U', 'Mario', 'Rossi', 'attivo')`
    )
    .run().lastInsertRowid as number
})
afterEach(() => {
  _testDb?.close()
  _testDb = null
})

function emetti(anno: number): RicevutaConRighe {
  return creaRicevuta({
    clienteId,
    dataEmissione: `${anno}-03-15`,
    metodo_pagamento: 'contanti',
    stato_pagamento: 'pagato',
    righe: [{ tipo: 'libera', descrizione: 'Servizio', prezzo: 10 }]
  })
}

describe('dopo la conversione la prossima ricevuta ha lo stesso numero di prima', () => {
  /** Simula un database precedente con il numero iniziale 50 per il 2026. */
  function converti(emesseFino: number): void {
    for (let i = 0; i < emesseFino; i++) emetti(2026)
    const db = _testDb!
    rollbackMigration(db, 11)
    db.prepare(`UPDATE app_settings SET value = '50' WHERE key = 'receipt_start_number'`).run()
    db.prepare(
      `UPDATE app_settings SET value = '2026' WHERE key = 'receipt_start_number_year'`
    ).run()
    runMigrations(db)
  }

  it('iniziale 50 senza ricevute → 50', () => {
    converti(0)
    expect(emetti(2026).numero).toBe(50)
  })

  it('iniziale 50 con ultima emessa 60 → 61', () => {
    converti(60)
    expect(emetti(2026).numero).toBe(61)
  })
})

describe('creazione con numerazione impostata', () => {
  it('anno futuro: parte dal valore impostato; un anno non impostato parte da 1', () => {
    salvaNumerazione([{ anno: 2027, ultimo_numero: 49 }])
    expect(emetti(2027).numero).toBe(50)
    expect(emetti(2027).numero).toBe(51)
    expect(emetti(2028).numero).toBe(1)
  })

  it('un valore si può abbassare fino all’ultima emessa, non sotto', () => {
    salvaNumerazione([{ anno: 2026, ultimo_numero: 117 }])
    emetti(2026) // 118
    salvaNumerazione([{ anno: 2026, ultimo_numero: 200 }])
    expect(() => salvaNumerazione([{ anno: 2026, ultimo_numero: 117 }])).toThrow(
      'NUMERAZIONE_SOTTO_ULTIMA_EMESSA:2026:118'
    )
    salvaNumerazione([{ anno: 2026, ultimo_numero: 118 }])
    expect(emetti(2026).numero).toBe(119)
  })

  it('una ricevuta annullata conta come emessa', () => {
    emetti(2026)
    annullaRicevuta(emetti(2026).id)
    expect(() => salvaNumerazione([{ anno: 2026, ultimo_numero: 1 }])).toThrow(
      'NUMERAZIONE_SOTTO_ULTIMA_EMESSA:2026:2'
    )
    expect(emetti(2026).numero).toBe(3)
  })

  it('le ricevute già emesse non cambiano numero se cambia la numerazione', () => {
    const r = emetti(2026)
    salvaNumerazione([{ anno: 2026, ultimo_numero: 500 }])
    expect(getRicevuta(r.id)?.numero).toBe(1)
  })
})

describe('salvaNumerazione', () => {
  it('tutto o niente: con una voce non valida non cambia nulla', () => {
    emetti(2026)
    salvaNumerazione([{ anno: 2027, ultimo_numero: 49 }])
    const prima = leggiNumerazione()
    expect(() =>
      salvaNumerazione([
        { anno: 2028, ultimo_numero: 10 },
        { anno: 2026, ultimo_numero: 0 }
      ])
    ).toThrow('NUMERAZIONE_SOTTO_ULTIMA_EMESSA:2026:1')
    expect(leggiNumerazione()).toEqual(prima)
  })

  it('un anno tolto senza ricevute sparisce; uno con ricevute resta', () => {
    emetti(2001)
    salvaNumerazione([
      { anno: 2001, ultimo_numero: 30 },
      { anno: 2090, ultimo_numero: 5 }
    ])
    const dopo = salvaNumerazione([])
    expect(dopo.find((v) => v.anno === 2090)).toBeUndefined()
    expect(dopo.find((v) => v.anno === 2001)).toEqual({
      anno: 2001,
      ultimo_numero: 1,
      ultimo_emesso: 1
    })
  })

  it.each([
    [[{ anno: 1999, ultimo_numero: 0 }], 'NUMERAZIONE_ANNO_NON_VALIDO'],
    [[{ anno: 2101, ultimo_numero: 0 }], 'NUMERAZIONE_ANNO_NON_VALIDO'],
    [[{ anno: 2026.5, ultimo_numero: 0 }], 'NUMERAZIONE_ANNO_NON_VALIDO'],
    [
      [
        { anno: 2026, ultimo_numero: 1 },
        { anno: 2026, ultimo_numero: 2 }
      ],
      'NUMERAZIONE_ANNO_DOPPIO'
    ],
    [[{ anno: 2026, ultimo_numero: -1 }], 'NUMERAZIONE_NUMERO_NON_VALIDO'],
    [[{ anno: 2026, ultimo_numero: 1.5 }], 'NUMERAZIONE_NUMERO_NON_VALIDO'],
    [[{ anno: 2026, ultimo_numero: 1_000_000 }], 'NUMERAZIONE_NUMERO_NON_VALIDO'],
    [[{ anno: 2026, ultimo_numero: NaN }], 'NUMERAZIONE_NUMERO_NON_VALIDO']
  ])('rifiuta %j', (voci, errore) => {
    expect(() => salvaNumerazione(voci)).toThrow(errore)
  })

  it('accetta gli estremi ammessi', () => {
    expect(() =>
      salvaNumerazione([
        { anno: 2000, ultimo_numero: 0 },
        { anno: 2100, ultimo_numero: 999999 }
      ])
    ).not.toThrow()
  })

  it('un elenco che non è un array non cancella nulla', () => {
    salvaNumerazione([{ anno: 2027, ultimo_numero: 49 }])
    expect(() => salvaNumerazione('' as unknown as [])).toThrow()
    expect(emetti(2027).numero).toBe(50)
  })
})

describe('dati già registrati fuori dai limiti (un refuso nella data di una ricevuta)', () => {
  it.each([1999, 2202])('l’anno %i con ricevute si può salvare', (anno) => {
    emetti(anno)
    expect(() => salvaNumerazione(leggiNumerazione())).not.toThrow()
    expect(emetti(anno).numero).toBe(2)
  })

  it('un ultimo numero oltre 999999 si può salvare se è quello dell’ultima emessa', () => {
    emetti(2026)
    _testDb!.prepare('UPDATE ricevute SET numero = 1000005').run()
    expect(() => salvaNumerazione([{ anno: 2026, ultimo_numero: 1000005 }])).not.toThrow()
    expect(() => salvaNumerazione([{ anno: 2026, ultimo_numero: 1000006 }])).toThrow(
      'NUMERAZIONE_NUMERO_NON_VALIDO'
    )
  })
})

describe('leggiNumerazione', () => {
  it('contiene sempre l’anno corrente', () => {
    expect(leggiNumerazione()).toEqual([{ anno: ANNO, ultimo_numero: 0, ultimo_emesso: 0 }])
  })

  it('unisce anni impostati e con ricevute, in ordine decrescente', () => {
    emetti(2001)
    emetti(2001)
    salvaNumerazione([
      { anno: 2001, ultimo_numero: 7 },
      { anno: 2095, ultimo_numero: 3 }
    ])
    expect(leggiNumerazione()).toEqual([
      { anno: 2095, ultimo_numero: 3, ultimo_emesso: 0 },
      { anno: ANNO, ultimo_numero: 0, ultimo_emesso: 0 },
      { anno: 2001, ultimo_numero: 7, ultimo_emesso: 2 }
    ])
  })
})

describe('validaNumerazione: input che non è quello atteso', () => {
  it.each([[null], [undefined], [5], ['2026']])('elemento %j: codice NUMERAZIONE_*', (voce) => {
    expect(() => validaNumerazione([voce] as never, new Map())).toThrow(
      'NUMERAZIONE_ANNO_NON_VALIDO'
    )
  })
})
