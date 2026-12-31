import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import Database from 'better-sqlite3-multiple-ciphers'

vi.mock('electron', () => ({
  app: {
    getPath: (_name: string) => '/tmp/gymmanager-test-settings'
  }
}))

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
import { applyAppSettingsToDb } from '../../src/main/settings/store'

beforeEach(() => {
  _testDb = new Database(':memory:')
  _testDb.pragma('foreign_keys = ON')
  runMigrations(_testDb)
})
afterEach(() => {
  if (_testDb && _testDb.open) _testDb.close()
  _testDb = null
})

describe('applyAppSettingsToDb (WP2: A14)', () => {
  it('fa upsert dei soli campi presenti in app_settings', () => {
    const db = _testDb!
    applyAppSettingsToDb(db, { dicitura_pie: 'Grazie', ragione_sociale: 'ASD Test' })

    const n = db.prepare(`SELECT value FROM app_settings WHERE key = 'dicitura_pie'`).get() as { value: string }
    const r = db.prepare(`SELECT value FROM app_settings WHERE key = 'ragione_sociale'`).get() as { value: string }
    expect(n.value).toBe('Grazie')
    expect(r.value).toBe('ASD Test')
  })

  it('è idempotente: ri-applicare aggiorna senza creare duplicati', () => {
    const db = _testDb!
    applyAppSettingsToDb(db, { dicitura_pie: 'Uno' })
    applyAppSettingsToDb(db, { dicitura_pie: 'Due' })
    const rows = db.prepare(`SELECT COUNT(*) AS c FROM app_settings WHERE key = 'dicitura_pie'`).get() as { c: number }
    const val = db.prepare(`SELECT value FROM app_settings WHERE key = 'dicitura_pie'`).get() as { value: string }
    expect(rows.c).toBe(1)
    expect(val.value).toBe('Due')
  })

  it('non scrive nulla per i campi non presenti', () => {
    const db = _testDb!
    applyAppSettingsToDb(db, { dicitura_pie: 'Sette' })
    const r = db.prepare(`SELECT value FROM app_settings WHERE key = 'ragione_sociale'`).get()
    expect(r).toBeUndefined()
  })

  it('coerce backup_on_close booleano in stringa', () => {
    const db = _testDb!
    applyAppSettingsToDb(db, { backup_on_close: false })
    const f = db.prepare(`SELECT value FROM app_settings WHERE key = 'backup_on_close'`).get() as { value: string }
    expect(f.value).toBe('false')

    applyAppSettingsToDb(db, { backup_on_close: true })
    const t = db.prepare(`SELECT value FROM app_settings WHERE key = 'backup_on_close'`).get() as { value: string }
    expect(t.value).toBe('true')
  })
})
