import type Database from 'better-sqlite3-multiple-ciphers'
import type { Migration } from '../migrations'

/**
 * Invariante 6: la numerazione ricevute si imposta per anno (anche futuro) come
 * "ultimo numero raggiunto". Sostituisce le chiavi `receipt_start_number` e
 * `receipt_start_number_year` di app_settings (un solo anno alla volta).
 * Conversione: ultimo = iniziale - 1, così la prossima ricevuta ha lo stesso numero.
 */
const migration011: Migration = {
  version: 11,
  description: 'Numerazione ricevute per anno (tabella numerazione_ricevute)',

  up(db: Database.Database): void {
    db.exec(`
      CREATE TABLE numerazione_ricevute (
        anno          INTEGER PRIMARY KEY,
        ultimo_numero INTEGER NOT NULL CHECK (ultimo_numero >= 0)
      )
    `)

    const leggi = db.prepare('SELECT value FROM app_settings WHERE key = ?')
    const intero = (chiave: string): number => {
      const riga = leggi.get(chiave) as { value: string } | undefined
      // parseInt come la lettura precedente: NaN (illeggibile) non supera i confronti sotto
      return parseInt(riga?.value ?? '', 10)
    }
    const iniziale = intero('receipt_start_number')
    const anno = intero('receipt_start_number_year')

    if (iniziale > 1 && anno > 0) {
      db.prepare('INSERT INTO numerazione_ricevute (anno, ultimo_numero) VALUES (?, ?)').run(
        anno,
        iniziale - 1
      )
    }

    db.exec(
      `DELETE FROM app_settings WHERE key IN ('receipt_start_number', 'receipt_start_number_year')`
    )
  },

  down(db: Database.Database): void {
    // Le chiavi reggono un solo anno: quello corrente, altrimenti il più recente
    const riga = db
      .prepare(
        `SELECT anno, ultimo_numero FROM numerazione_ricevute
         ORDER BY anno = CAST(strftime('%Y', 'now', 'localtime') AS INTEGER) DESC, anno DESC
         LIMIT 1`
      )
      .get() as { anno: number; ultimo_numero: number } | undefined

    const scrivi = db.prepare('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)')
    scrivi.run('receipt_start_number', String(riga ? riga.ultimo_numero + 1 : 1))
    scrivi.run('receipt_start_number_year', String(riga?.anno ?? 0))

    db.exec('DROP TABLE numerazione_ricevute')
  }
}

export default migration011
