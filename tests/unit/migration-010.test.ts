/**
 * Migrazione 010: data di pagamento sulle voci, con recupero per le voci già pagate.
 */
import { describe, it, expect, vi } from 'vitest'
import Database from 'better-sqlite3-multiple-ciphers'

vi.mock('electron-log', () => ({
  default: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() }
}))

import migration001 from '../../src/main/db/migrations/001_initial'
import migration002 from '../../src/main/db/migrations/002_clients'
import migration003 from '../../src/main/db/migrations/003_memberships'
import migration004 from '../../src/main/db/migrations/004_receipts'
import migration005 from '../../src/main/db/migrations/005_update_test'
import migration006 from '../../src/main/db/migrations/006_receipts_assistito_cf'
import migration007 from '../../src/main/db/migrations/007_tutore_fk'
import migration008 from '../../src/main/db/migrations/008_receipt_start_year'
import migration009 from '../../src/main/db/migrations/009_receipts_dati_attivita'
import migration010 from '../../src/main/db/migrations/010_data_pagamento_voci'

describe('migrazione 010 — data di pagamento delle voci', () => {
  it('ricava la data dalla prima ricevuta emessa, altrimenti dalla data di inizio; le non pagate restano senza', () => {
    const db = new Database(':memory:')
    for (const m of [migration001, migration002, migration003, migration004, migration005, migration006, migration007, migration008, migration009]) {
      m.up(db)
    }

    const cliente = Number(
      db.prepare(`INSERT INTO clienti (nome, cognome, codice_fiscale) VALUES ('Mario', 'Rossi', 'RSSMRA85T10H501Z')`).run()
        .lastInsertRowid
    )
    const tipo = Number(
      db.prepare(`INSERT INTO tipi_iscrizione (nome, durata_mesi, prezzo_default) VALUES ('Annuale', 12, 30)`).run()
        .lastInsertRowid
    )
    const iscrizione = db.prepare(
      `INSERT INTO iscrizioni_cliente (cliente_id, tipo_iscrizione_id, data_inizio, data_scadenza, prezzo, stato_pagamento, stato)
       VALUES (?, ?, ?, '2026-12-31', 30, ?, 'scaduta')`
    )
    const conRicevuta = Number(iscrizione.run(cliente, tipo, '2026-01-10', 'pagato').lastInsertRowid)
    const soloAnnullata = Number(iscrizione.run(cliente, tipo, '2026-02-10', 'pagato').lastInsertRowid)
    const nonPagata = Number(iscrizione.run(cliente, tipo, '2026-03-10', 'da_incassare').lastInsertRowid)

    const ricevuta = db.prepare(
      `INSERT INTO ricevute (numero, anno, data_emissione, cliente_id, intestatario_nome, intestatario_cognome,
         intestatario_cf, totale, metodo_pagamento, stato_pagamento, stato)
       VALUES (?, 2026, ?, ?, 'Mario', 'Rossi', 'RSSMRA85T10H501Z', 30, 'contanti', 'pagato', ?)`
    )
    const riga = db.prepare(
      `INSERT INTO righe_ricevuta (ricevuta_id, tipo, riferimento_id, descrizione, prezzo) VALUES (?, 'iscrizione', ?, 'Annuale', 30)`
    )
    riga.run(ricevuta.run(1, '2026-01-20', cliente, 'emessa').lastInsertRowid, conRicevuta)
    riga.run(ricevuta.run(2, '2026-02-20', cliente, 'annullata').lastInsertRowid, soloAnnullata)

    migration010.up(db)

    const data = (id: number): string | null =>
      (db.prepare('SELECT data_pagamento FROM iscrizioni_cliente WHERE id = ?').get(id) as { data_pagamento: string | null })
        .data_pagamento
    expect(data(conRicevuta)).toBe('2026-01-20')
    expect(data(soloAnnullata)).toBe('2026-02-10')
    expect(data(nonPagata)).toBeNull()
    db.close()
  })
})
