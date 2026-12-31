/**
 * Test di integrazione per i filtri di listClienti (clients-repository).
 * DB SQLite in-memory + runMigrations, getDatabase() mockato.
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
  listClienti,
  createCliente,
  getCliente,
  updateCliente,
  getNextNumeroTessera,
  listTutelati
} from '../../src/main/db/clients-repository'
import {
  addCertificato,
  getUltimoCertificato,
  listCertificati,
  rimuoviCertificati
} from '../../src/main/db/certificates-repository'

function creaCliente(db: Database.Database, cf: string): number {
  const info = db
    .prepare(`INSERT INTO clienti (nome, cognome, codice_fiscale) VALUES ('Mario', 'Rossi', ?)`)
    .run(cf)
  return info.lastInsertRowid as number
}

function creaTipoIscrizione(db: Database.Database): number {
  const info = db
    .prepare(`INSERT INTO tipi_iscrizione (nome, durata_mesi, prezzo_default) VALUES ('Annuale', 12, 30)`)
    .run()
  return info.lastInsertRowid as number
}

function inserisciIscrizione(
  db: Database.Database,
  clienteId: number,
  tipoId: number,
  stato: 'attiva' | 'scaduta' | 'invalidata'
): void {
  db.prepare(
    `INSERT INTO iscrizioni_cliente
      (cliente_id, tipo_iscrizione_id, data_inizio, data_scadenza, prezzo, stato_pagamento, stato)
     VALUES (?, ?, '2000-01-01', '2000-12-31', 30, 'da_incassare', ?)`
  ).run(clienteId, tipoId, stato)
}

beforeEach(() => {
  _testDb = new Database(':memory:')
  _testDb.pragma('foreign_keys = ON')
  runMigrations(_testDb)
})

afterEach(() => {
  if (_testDb && _testDb.open) _testDb.close()
  _testDb = null
})

describe('listClienti — filtro stato_iscrizione="scaduta" (WP1: A15a)', () => {
  it('include un cliente con un\'iscrizione scaduta', () => {
    const db = _testDb!
    const tipoId = creaTipoIscrizione(db)
    const c = creaCliente(db, 'RSSMRA85T10H501Z')
    inserisciIscrizione(db, c, tipoId, 'scaduta')

    const result = listClienti({ stato_iscrizione: 'scaduta' })

    expect(result.map((r) => r.id)).toContain(c)
  })

  it('A15a: NON include un cliente con sole iscrizioni invalidate', () => {
    const db = _testDb!
    const tipoId = creaTipoIscrizione(db)
    const c = creaCliente(db, 'BNCNNA10A01H501X')
    inserisciIscrizione(db, c, tipoId, 'invalidata')

    const result = listClienti({ stato_iscrizione: 'scaduta' })

    expect(result.map((r) => r.id)).not.toContain(c)
  })

  it('NON include un cliente con iscrizione attiva', () => {
    const db = _testDb!
    const tipoId = creaTipoIscrizione(db)
    const c = creaCliente(db, 'VRDLGU90A01H501A')
    inserisciIscrizione(db, c, tipoId, 'attiva')

    const result = listClienti({ stato_iscrizione: 'scaduta' })

    expect(result.map((r) => r.id)).not.toContain(c)
  })

  it('NON include un cliente con iscrizione scaduta MA anche una attiva (già rinnovato)', () => {
    const db = _testDb!
    const tipoId = creaTipoIscrizione(db)
    const c = creaCliente(db, 'TSTCLN99A01H501Q')
    inserisciIscrizione(db, c, tipoId, 'scaduta') // vecchia
    inserisciIscrizione(db, c, tipoId, 'attiva') // rinnovata

    const result = listClienti({ stato_iscrizione: 'scaduta' })

    expect(result.map((r) => r.id)).not.toContain(c)
  })
})

describe('createCliente — numero_tessera (WP2: A8)', () => {
  it('assegna numeri tessera progressivi quando non specificati', () => {
    const a = createCliente({ nome: 'Mario', cognome: 'Rossi', codice_fiscale: 'RSSMRA85T10H501Z' })
    const b = createCliente({ nome: 'Lucia', cognome: 'Verdi', codice_fiscale: 'VRDLCU90A41H501B' })
    expect(a.numero_tessera).toBe('1')
    expect(b.numero_tessera).toBe('2')
  })

  it('A8: un numero_tessera duplicato (override) lancia NUMERO_TESSERA_DUPLICATO', () => {
    createCliente({ numero_tessera: '100', nome: 'Mario', cognome: 'Rossi', codice_fiscale: 'RSSMRA85T10H501Z' })
    expect(() =>
      createCliente({ numero_tessera: '100', nome: 'Lucia', cognome: 'Verdi', codice_fiscale: 'VRDLCU90A41H501B' })
    ).toThrow('NUMERO_TESSERA_DUPLICATO')
  })

  it('getNextNumeroTessera tiene conto del massimo numerico esistente', () => {
    createCliente({ numero_tessera: '50', nome: 'Mario', cognome: 'Rossi', codice_fiscale: 'RSSMRA85T10H501Z' })
    expect(getNextNumeroTessera()).toBe('51')
  })

  it('A8: un codice_fiscale duplicato NON viene etichettato come NUMERO_TESSERA_DUPLICATO', () => {
    createCliente({ nome: 'Mario', cognome: 'Rossi', codice_fiscale: 'RSSMRA85T10H501Z' })
    // Stesso CF, tessera diversa (auto) → deve violare il UNIQUE su codice_fiscale, non su numero_tessera
    expect(() =>
      createCliente({ nome: 'Luigi', cognome: 'Bianchi', codice_fiscale: 'RSSMRA85T10H501Z' })
    ).toThrow(/UNIQUE constraint failed: clienti\.codice_fiscale/i)
  })
})

describe('listClienti — filtro certificato in scadenza oggi (WP2: A11)', () => {
  it('un certificato che scade OGGI è "in_scadenza", non "scaduto"', () => {
    const db = _testDb!
    const c = creaCliente(db, 'RSSMRA85T10H501Z')
    // Schema reale di certificati_medici: id, cliente_id, tipo, data_scadenza, data_inserimento.
    // NON esiste data_rilascio — adattato rispetto alla spec del task.
    // tipo è NOT NULL, nessun CHECK constraint rilevato: usiamo 'agonistico'.
    db.prepare(
      `INSERT INTO certificati_medici (cliente_id, tipo, data_scadenza)
       VALUES (?, 'agonistico', date('now'))`
    ).run(c)

    const inScadenza = listClienti({ stato_certificato: 'in_scadenza' }, 30)
    const scaduti = listClienti({ stato_certificato: 'scaduto' }, 30)

    expect(inScadenza.map((r) => r.id)).toContain(c)
    expect(scaduti.map((r) => r.id)).not.toContain(c)
  })

  it('un certificato scaduto IERI è "scaduto", non "in_scadenza"', () => {
    const db = _testDb!
    const c = creaCliente(db, 'VRDMRA00T10H501K')
    db.prepare(
      `INSERT INTO certificati_medici (cliente_id, tipo, data_scadenza)
       VALUES (?, 'agonistico', date('now','-1 day'))`
    ).run(c)

    const scaduti = listClienti({ stato_certificato: 'scaduto' }, 30)
    const inScadenza = listClienti({ stato_certificato: 'in_scadenza' }, 30)

    expect(scaduti.map((r) => r.id)).toContain(c)
    expect(inScadenza.map((r) => r.id)).not.toContain(c)
  })
})

describe('listClienti — certificato attuale = ultimo registrato', () => {
  function inserisciCert(db: Database.Database, clienteId: number, tipo: string, scadenza: string): void {
    db.prepare(
      `INSERT INTO certificati_medici (cliente_id, tipo, data_scadenza) VALUES (?, ?, ?)`
    ).run(clienteId, tipo, scadenza)
  }

  it("con la stessa scadenza mostra il tipo dell'ultimo aggiornamento", () => {
    const db = _testDb!
    const c = creaCliente(db, 'RSSMRA85T10H501Z')
    inserisciCert(db, c, 'non_agonistico', '2030-01-31')
    inserisciCert(db, c, 'agonistico', '2030-01-31')

    const riga = listClienti().find((r) => r.id === c)
    expect(riga?.cert_tipo).toBe('agonistico')
  })

  it("con una scadenza più vicina vale comunque l'ultimo aggiornamento", () => {
    const db = _testDb!
    const c = creaCliente(db, 'RSSMRA85T10H501Z')
    inserisciCert(db, c, 'non_agonistico', '2031-06-30')
    inserisciCert(db, c, 'agonistico', '2030-01-31')

    const riga = listClienti().find((r) => r.id === c)
    expect(riga).toMatchObject({ cert_tipo: 'agonistico', cert_scadenza: '2030-01-31' })
  })
})

describe('listClienti — filtro certificato "da_gestire" (B9)', () => {
  it('include in scadenza E scaduti, esclude validi e senza certificato', () => {
    const db = _testDb!
    const inScad = creaCliente(db, 'AAAINS80A01H501A')
    const scaduto = creaCliente(db, 'AAASCA80A01H501B')
    const valido = creaCliente(db, 'AAAVAL80A01H501C')
    const senza = creaCliente(db, 'AAANES80A01H501D')

    db.prepare(
      `INSERT INTO certificati_medici (cliente_id, tipo, data_scadenza)
       VALUES (?, 'agonistico', date('now','+10 day'))`
    ).run(inScad)
    db.prepare(
      `INSERT INTO certificati_medici (cliente_id, tipo, data_scadenza)
       VALUES (?, 'agonistico', date('now','-1 day'))`
    ).run(scaduto)
    db.prepare(
      `INSERT INTO certificati_medici (cliente_id, tipo, data_scadenza)
       VALUES (?, 'agonistico', date('now','+100 day'))`
    ).run(valido)

    const daGestire = listClienti({ stato_certificato: 'da_gestire' }, 30).map((r) => r.id)

    expect(daGestire).toContain(inScad)
    expect(daGestire).toContain(scaduto)
    expect(daGestire).not.toContain(valido)
    expect(daGestire).not.toContain(senza)
  })

  it('rispetta la finestra di preavviso passata', () => {
    const db = _testDb!
    const c = creaCliente(db, 'AAAWIN80A01H501E')
    db.prepare(
      `INSERT INTO certificati_medici (cliente_id, tipo, data_scadenza)
       VALUES (?, 'agonistico', date('now','+20 day'))`
    ).run(c)

    expect(listClienti({ stato_certificato: 'da_gestire' }, 10).map((r) => r.id)).not.toContain(c)
    expect(listClienti({ stato_certificato: 'da_gestire' }, 30).map((r) => r.id)).toContain(c)
  })
})

// ---------------------------------------------------------------------------
// B7 — tutore_id: JOIN derivato e validazioni
// ---------------------------------------------------------------------------

describe('B7 — tutore_id: campi derivati via JOIN e validazioni', () => {
  it('collega un tutore via tutore_id ed espone i campi tutore_* derivati in getCliente', () => {
    const tutore = createCliente({
      nome: 'Mario',
      cognome: 'Rossi',
      codice_fiscale: 'RSSMRA80A01H501U',
      via: 'Via Roma',
      civico: '1',
      citta: 'Roma',
      cap: '00100'
    })
    const minore = createCliente({
      nome: 'Luca',
      cognome: 'Rossi',
      codice_fiscale: 'RSSLCU15A01H501A',
      data_nascita: '2015-01-01',
      tutore_id: tutore.id
    })
    const letto = getCliente(minore.id)!
    expect(letto.tutore_id).toBe(tutore.id)
    expect(letto.tutore_nome).toBe('Mario')
    expect(letto.tutore_cf).toBe('RSSMRA80A01H501U')
    expect(letto.tutore_via).toBe('Via Roma')
  })

  it('rifiuta un tutore inesistente con TUTORE_NON_TROVATO', () => {
    expect(() =>
      createCliente({
        nome: 'X',
        cognome: 'Y',
        codice_fiscale: 'XYXXYX80A01H501V',
        tutore_id: 999999
      })
    ).toThrow('TUTORE_NON_TROVATO')
  })

  it('rifiuta il self-reference in updateCliente con TUTORE_SE_STESSO', () => {
    const c = createCliente({
      nome: 'Alberto',
      cognome: 'Belli',
      codice_fiscale: 'BLLLRT80A01H501W'
    })
    expect(() => updateCliente(c.id, { tutore_id: c.id })).toThrow('TUTORE_SE_STESSO')
  })

  it('listTutelati restituisce i soli clienti collegati al tutore, ordinati per cognome e nome', () => {
    const tutore = createCliente({ nome: 'Mario', cognome: 'Rossi', codice_fiscale: 'RSSMRA80A01H501U' })
    const altro = createCliente({ nome: 'Anna', cognome: 'Neri', codice_fiscale: 'NRENNA80A41H501X' })
    const zeta = createCliente({
      nome: 'Zoe', cognome: 'Verdi', codice_fiscale: 'VRDZOE15A41H501B', tutore_id: tutore.id
    })
    const alfa = createCliente({
      nome: 'Luca', cognome: 'Bianchi', codice_fiscale: 'BNCLCU15A01H501C', tutore_id: tutore.id
    })
    createCliente({
      nome: 'Ugo', cognome: 'Gialli', codice_fiscale: 'GLLUGO15A01H501D', tutore_id: altro.id
    })

    expect(listTutelati(tutore.id).map((c) => c.id)).toEqual([alfa.id, zeta.id])
    expect(listTutelati(zeta.id)).toEqual([])
  })
})

describe('listClienti — elenco della pagina Clienti', () => {
  it('ordina per cognome e nome senza distinguere maiuscole', () => {
    const z = createCliente({ nome: 'Anna', cognome: 'zanetti', codice_fiscale: 'ZNTNNA80A41H501X' })
    const b2 = createCliente({ nome: 'Marco', cognome: 'Bianchi', codice_fiscale: 'BNCMRC80A01H501Y' })
    const b1 = createCliente({ nome: 'Luca', cognome: 'Bianchi', codice_fiscale: 'BNCLCU80A01H501W' })

    expect(listClienti().map((r) => r.id)).toEqual([b1.id, b2.id, z.id])
  })

  it("mostra l'ultima iscrizione scaduta quando non ce n'è una attiva", () => {
    const db = _testDb!
    const tipoId = creaTipoIscrizione(db)
    const c = creaCliente(db, 'RSSMRA85T10H501Z')
    db.prepare(
      `INSERT INTO iscrizioni_cliente (cliente_id, tipo_iscrizione_id, data_inizio, data_scadenza, prezzo, stato)
       VALUES (?, ?, '2023-01-01', '2023-12-31', 30, 'scaduta'), (?, ?, '2024-01-01', '2024-12-31', 30, 'scaduta')`
    ).run(c, tipoId, c, tipoId)

    const [row] = listClienti()
    expect(row.iscrizione_stato).toBe('scaduta')
    expect(row.iscrizione_scadenza).toBe('2024-12-31')
  })

  it("preferisce l'iscrizione attiva a quelle scadute o invalidate", () => {
    const db = _testDb!
    const tipoId = creaTipoIscrizione(db)
    const c = creaCliente(db, 'RSSMRA85T10H501Z')
    inserisciIscrizione(db, c, tipoId, 'scaduta')
    inserisciIscrizione(db, c, tipoId, 'invalidata')
    inserisciIscrizione(db, c, tipoId, 'attiva')

    const rows = listClienti()
    expect(rows).toHaveLength(1)
    expect(rows[0].iscrizione_stato).toBe('attiva')
  })

  it('trova il cliente per nome completo in entrambi gli ordini e per numero di tessera', () => {
    const c = createCliente({
      numero_tessera: '742', nome: 'Mario', cognome: 'Rossi', codice_fiscale: 'RSSMRA85T10H501Z'
    })
    createCliente({ nome: 'Lucia', cognome: 'Verdi', codice_fiscale: 'VRDLCU90A41H501B' })

    expect(listClienti({ search: 'Mario Rossi' }).map((r) => r.id)).toEqual([c.id])
    expect(listClienti({ search: 'Rossi Mario' }).map((r) => r.id)).toEqual([c.id])
    expect(listClienti({ search: '742' }).map((r) => r.id)).toEqual([c.id])
  })

  it('il filtro certificato "mancante" restituisce chi non ha un certificato', () => {
    const db = _testDb!
    const senza = creaCliente(db, 'RSSMRA85T10H501Z')
    const con = creaCliente(db, 'VRDLCU90A41H501B')
    db.prepare(
      `INSERT INTO certificati_medici (cliente_id, tipo, data_scadenza) VALUES (?, 'non_agonistico', '2099-01-01')`
    ).run(con)

    expect(listClienti({ stato_certificato: 'mancante' }).map((r) => r.id)).toEqual([senza])
  })

  it('riporta nome e colore degli abbonamenti attivi, anche con virgole nel nome', () => {
    const db = _testDb!
    const c = creaCliente(db, 'RSSMRA85T10H501Z')
    creaCliente(db, 'VRDLCU90A41H501B')
    for (const [nome, colore] of [['Sala pesi, corsi e sauna', '#2563EB'], ['Nuoto', '#0D9488']]) {
      const tipo = db.prepare('INSERT INTO tipi_abbonamento (nome, colore) VALUES (?, ?)').run(nome, colore)
        .lastInsertRowid as number
      db.prepare(
        `INSERT INTO abbonamenti_cliente (cliente_id, tipo_abbonamento_id, data_inizio, data_scadenza, prezzo)
         VALUES (?, ?, '2025-01-01', '2099-01-31', 40)`
      ).run(c, tipo)
    }

    const righe = listClienti()
    const con = righe.find((r) => r.id === c)!
    expect(con.abbonamenti_attivi_count).toBe(2)
    expect(con.abbonamenti_attivi).toEqual([
      { nome: 'Sala pesi, corsi e sauna', colore: '#2563EB' },
      { nome: 'Nuoto', colore: '#0D9488' },
    ])
    expect(righe.find((r) => r.id !== c)!.abbonamenti_attivi).toEqual([])
  })
})

describe('rimuoviCertificati', () => {
  it('elimina tutti i certificati del cliente, che risulta senza certificato', () => {
    const cliente = creaCliente(_testDb!, 'RSSMRA80A01H501U')
    const altro = creaCliente(_testDb!, 'VRDLCU90A01H501Y')
    addCertificato({ cliente_id: cliente, tipo: 'agonistico', data_scadenza: '2099-01-01' })
    addCertificato({ cliente_id: cliente, tipo: 'non_agonistico', data_scadenza: '2000-01-01' })
    addCertificato({ cliente_id: altro, tipo: 'agonistico', data_scadenza: '2099-01-01' })

    rimuoviCertificati(cliente)

    expect(listCertificati(cliente)).toEqual([])
    expect(getUltimoCertificato(cliente)).toBeNull()
    expect(listCertificati(altro)).toHaveLength(1)
    expect(listClienti({ stato_certificato: 'mancante' }).map((c) => c.id)).toEqual([cliente])
  })
})
