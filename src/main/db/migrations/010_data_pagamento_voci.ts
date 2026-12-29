import type Database from 'better-sqlite3-multiple-ciphers'
import type { Migration } from '../migrations'

/**
 * Data di pagamento su iscrizioni e abbonamenti dei clienti.
 *
 * Serve a calcolare l'incassato di un periodo dai pagamenti registrati, non dalle ricevute:
 * ricevuta e pagamento sono disaccoppiati (invariante 5), quindi un pagamento può non avere
 * ricevuta e lo stato di pagamento salvato sulla ricevuta non si aggiorna.
 *
 * Le voci già pagate non hanno una data registrata: si ricava dalla prima ricevuta emessa che
 * le copre e, in mancanza, dalla data di inizio della voce (assunzione, vedi OPEN-QUESTIONS).
 */
const migration010: Migration = {
  version: 10,
  description: 'Data di pagamento di iscrizioni e abbonamenti dei clienti',

  up(db: Database.Database): void {
    db.exec(`ALTER TABLE iscrizioni_cliente ADD COLUMN data_pagamento TEXT`)
    db.exec(`ALTER TABLE abbonamenti_cliente ADD COLUMN data_pagamento TEXT`)

    for (const [tabella, tipo] of [
      ['iscrizioni_cliente', 'iscrizione'],
      ['abbonamenti_cliente', 'abbonamento'],
    ] as const) {
      db.exec(`
        UPDATE ${tabella}
        SET data_pagamento = COALESCE(
          (SELECT MIN(r.data_emissione)
           FROM righe_ricevuta rr
           JOIN ricevute r ON r.id = rr.ricevuta_id
           WHERE rr.tipo = '${tipo}'
             AND rr.riferimento_id = ${tabella}.id
             AND r.stato = 'emessa'),
          data_inizio
        )
        WHERE stato_pagamento = 'pagato'
      `)
    }
  },

  down(db: Database.Database): void {
    // SQLite non supporta DROP COLUMN in modo portabile; no-op documentato (come la 006 e la 009)
    db.exec(`SELECT 1`)
  }
}

export default migration010
