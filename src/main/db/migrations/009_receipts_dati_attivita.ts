import type Database from 'better-sqlite3-multiple-ciphers'
import type { Migration } from '../migrations'

/**
 * Copia dei dati dell'attività sulla ricevuta (invariante 5, FUNZIONALITA: "i re-download
 * producono lo stesso documento"). Prima il PDF si rigenerava con ragione sociale, indirizzo,
 * CF/P.IVA e logo *attuali*: cambiandoli, una ricevuta vecchia riscaricata cambiava.
 *
 * Le ricevute già emesse restano con le colonne NULL: alla prima generazione del PDF ricevono
 * i dati correnti, che da quel momento restano fissi (vedi salvaDatiAttivitaSeMancanti).
 */
const migration009: Migration = {
  version: 9,
  description: 'Copia dei dati attività sulla ricevuta (ragione sociale, indirizzo, CF/P.IVA, logo)',

  up(db: Database.Database): void {
    db.exec(`ALTER TABLE ricevute ADD COLUMN attivita_ragione_sociale TEXT`)
    db.exec(`ALTER TABLE ricevute ADD COLUMN attivita_indirizzo TEXT`)
    db.exec(`ALTER TABLE ricevute ADD COLUMN attivita_cf_piva TEXT`)
    db.exec(`ALTER TABLE ricevute ADD COLUMN attivita_logo TEXT`)
  },

  down(db: Database.Database): void {
    // SQLite non supporta DROP COLUMN in modo portabile; no-op documentato (come la 006)
    db.exec(`SELECT 1`)
  }
}

export default migration009
