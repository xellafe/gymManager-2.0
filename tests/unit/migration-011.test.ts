/**
 * Migrazione 011: il numero iniziale (unico, per un solo anno) diventa
 * "ultimo numero raggiunto" per anno nella tabella numerazione_ricevute.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import Database from 'better-sqlite3-multiple-ciphers'

vi.mock('electron-log', () => ({
  default: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() }
}))

import { runMigrations, rollbackMigration } from '../../src/main/db/migrations'

let db: Database.Database

beforeEach(() => {
  db = new Database(':memory:')
  runMigrations(db)
  // Riporta il DB allo schema precedente, come quello di un'installazione esistente
  rollbackMigration(db, 11)
})
afterEach(() => {
  db.close()
})

function imposta(numero: string, anno: string): void {
  const upsert = db.prepare('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)')
  upsert.run('receipt_start_number', numero)
  upsert.run('receipt_start_number_year', anno)
}

const righe = (): unknown[] =>
  db.prepare('SELECT anno, ultimo_numero FROM numerazione_ricevute ORDER BY anno').all()

const chiavi = (): Record<string, string> =>
  Object.fromEntries(
    (
      db
        .prepare(`SELECT key, value FROM app_settings WHERE key LIKE 'receipt_start_number%'`)
        .all() as { key: string; value: string }[]
    ).map((r) => [r.key, r.value])
  )

describe('migrazione 011 — up', () => {
  it('converte il numero iniziale in ultimo numero = iniziale - 1 e toglie le chiavi', () => {
    imposta('50', '2026')
    runMigrations(db)
    expect(righe()).toEqual([{ anno: 2026, ultimo_numero: 49 }])
    expect(chiavi()).toEqual({})
  })

  it.each([
    ['1', '2026'],
    ['50', '0'],
    ['abc', '2026'],
    ['50', 'abc']
  ])('da numero %s e anno %s non crea righe', (numero, anno) => {
    imposta(numero, anno)
    runMigrations(db)
    expect(righe()).toEqual([])
    expect(chiavi()).toEqual({})
  })

  it('funziona anche se le chiavi mancano', () => {
    db.prepare(`DELETE FROM app_settings WHERE key LIKE 'receipt_start_number%'`).run()
    runMigrations(db)
    expect(righe()).toEqual([])
  })

  it('rifiuta un ultimo numero negativo', () => {
    runMigrations(db)
    expect(() =>
      db.prepare('INSERT INTO numerazione_ricevute (anno, ultimo_numero) VALUES (2026, -1)').run()
    ).toThrow(/CHECK/)
  })
})

describe('migrazione 011 — down', () => {
  const annoCorrente = new Date().getFullYear()

  function inserisci(anno: number, ultimo: number): void {
    db.prepare('INSERT INTO numerazione_ricevute (anno, ultimo_numero) VALUES (?, ?)').run(
      anno,
      ultimo
    )
  }

  it("ripristina le chiavi dall'anno corrente, se presente, e toglie la tabella", () => {
    runMigrations(db)
    inserisci(annoCorrente, 49)
    inserisci(annoCorrente + 1, 9)
    rollbackMigration(db, 11)
    expect(chiavi()).toEqual({
      receipt_start_number: '50',
      receipt_start_number_year: String(annoCorrente)
    })
    expect(
      db.prepare(`SELECT 1 FROM sqlite_master WHERE name = 'numerazione_ricevute'`).get()
    ).toBeUndefined()
  })

  it("senza l'anno corrente usa il più recente", () => {
    runMigrations(db)
    inserisci(annoCorrente - 2, 4)
    inserisci(annoCorrente - 1, 7)
    rollbackMigration(db, 11)
    expect(chiavi()).toEqual({
      receipt_start_number: '8',
      receipt_start_number_year: String(annoCorrente - 1)
    })
  })

  it('senza righe ripristina 1 e 0', () => {
    runMigrations(db)
    rollbackMigration(db, 11)
    expect(chiavi()).toEqual({ receipt_start_number: '1', receipt_start_number_year: '0' })
  })
})
