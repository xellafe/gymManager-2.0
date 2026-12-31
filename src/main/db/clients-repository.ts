import { getDatabase } from './database'
import type {
  AbbonamentoAttivoBreve,
  ClienteRow,
  CreateClienteInput,
  UpdateClienteInput,
  ClientiFilters
} from '../../types/shared'

// ── Helpers interni ───────────────────────────────────────────────────────────

/**
 * Verifica che tutoreId sia un cliente esistente e che non sia uguale a selfId.
 * Lancia 'TUTORE_SE_STESSO' o 'TUTORE_NON_TROVATO' se necessario.
 */
function validaTutore(
  db: ReturnType<typeof getDatabase>,
  tutoreId: number | null | undefined,
  selfId?: number
): void {
  if (tutoreId == null) return
  if (selfId !== undefined && tutoreId === selfId) throw new Error('TUTORE_SE_STESSO')
  const esiste = db.prepare('SELECT 1 FROM clienti WHERE id = ?').get(tutoreId)
  if (!esiste) throw new Error('TUTORE_NON_TROVATO')
}

/**
 * SELECT base per leggere un cliente con i campi tutore derivati via LEFT JOIN.
 */
const SELECT_CLIENTE = `
  SELECT c.*,
    tut.nome AS tutore_nome, tut.cognome AS tutore_cognome, tut.codice_fiscale AS tutore_cf,
    tut.via AS tutore_via, tut.civico AS tutore_civico, tut.citta AS tutore_citta,
    tut.provincia AS tutore_provincia, tut.cap AS tutore_cap
  FROM clienti c
  LEFT JOIN clienti tut ON tut.id = c.tutore_id
`

export function getNextNumeroTessera(): string {
  const db = getDatabase()
  const row = db
    .prepare(
      `SELECT COALESCE(MAX(CAST(numero_tessera AS INTEGER)), 0) + 1 AS next
       FROM clienti
       WHERE numero_tessera GLOB '[0-9]*'`
    )
    .get() as { next: number }
  return String(row.next)
}

export function createCliente(data: CreateClienteInput): ClienteRow {
  const db = getDatabase()

  // Valida l'esistenza del tutore prima di aprire la transazione
  validaTutore(db, data.tutore_id)

  let newId!: number

  const esegui = db.transaction(() => {
    const numeroTessera = data.numero_tessera ?? getNextNumeroTessera()

    const stmt = db.prepare(`
      INSERT INTO clienti (
        numero_tessera, nome, cognome, codice_fiscale,
        data_nascita, sesso, comune_nascita,
        via, civico, citta, provincia, cap,
        email, telefono, note,
        tutore_id
      ) VALUES (
        @numero_tessera, @nome, @cognome, @codice_fiscale,
        @data_nascita, @sesso, @comune_nascita,
        @via, @civico, @citta, @provincia, @cap,
        @email, @telefono, @note,
        @tutore_id
      )
    `)

    const info = stmt.run({
      numero_tessera: numeroTessera,
      nome: data.nome,
      cognome: data.cognome,
      codice_fiscale: data.codice_fiscale,
      data_nascita: data.data_nascita ?? null,
      sesso: data.sesso ?? null,
      comune_nascita: data.comune_nascita ?? null,
      via: data.via ?? null,
      civico: data.civico ?? null,
      citta: data.citta ?? null,
      provincia: data.provincia ?? null,
      cap: data.cap ?? null,
      email: data.email ?? null,
      telefono: data.telefono ?? null,
      note: data.note ?? null,
      tutore_id: data.tutore_id ?? null
    })

    newId = info.lastInsertRowid as number
  })

  try {
    esegui.immediate()
  } catch (err) {
    if (err instanceof Error && /UNIQUE constraint failed:\s*clienti\.numero_tessera/i.test(err.message)) {
      throw new Error('NUMERO_TESSERA_DUPLICATO')
    }
    throw err
  }

  const created = getCliente(newId)
  if (!created) {
    throw new Error('Errore durante la creazione del cliente: record non trovato dopo INSERT')
  }
  return created
}

export function getCliente(id: number): ClienteRow | null {
  const db = getDatabase()
  const row = db.prepare(`${SELECT_CLIENTE} WHERE c.id = ?`).get(id)
  return (row as ClienteRow) ?? null
}

/** Clienti di cui `tutoreId` è tutore legale, ordinati per cognome e nome. */
export function listTutelati(tutoreId: number): ClienteRow[] {
  const db = getDatabase()
  const rows = db
    .prepare(`${SELECT_CLIENTE} WHERE c.tutore_id = ? ORDER BY c.cognome, c.nome`)
    .all(tutoreId)
  return rows as ClienteRow[]
}

export function getClienteByCodiceFiscale(cf: string): ClienteRow | null {
  const db = getDatabase()
  const row = db.prepare(`${SELECT_CLIENTE} WHERE c.codice_fiscale = ?`).get(cf)
  return (row as ClienteRow) ?? null
}

export function updateCliente(id: number, data: UpdateClienteInput): ClienteRow {
  const db = getDatabase()

  const fields = Object.keys(data) as (keyof UpdateClienteInput)[]
  if (fields.length === 0) {
    const existing = getCliente(id)
    if (!existing) throw new Error(`Cliente con id ${id} non trovato`)
    return existing
  }

  // Valida il tutore se presente nel payload (include il controllo self-reference)
  if ('tutore_id' in data) {
    validaTutore(db, data.tutore_id as number | null, id)
  }

  const setClauses = fields.map((f) => `${f} = @${f}`).join(', ')
  const stmt = db.prepare(`
    UPDATE clienti
    SET ${setClauses}, data_modifica = datetime('now')
    WHERE id = @id
  `)

  stmt.run({ ...data, id })

  const updated = getCliente(id)
  if (!updated) throw new Error(`Cliente con id ${id} non trovato dopo UPDATE`)
  return updated
}

export function listClienti(filters?: ClientiFilters, giorniPreavvisoCert = 30): ClienteRow[] {
  const db = getDatabase()

  const stato = filters?.stato ?? 'attivo'
  const search = filters?.search ? `%${filters.search}%` : null
  const limit = filters?.limit ?? -1
  const offset = filters?.offset ?? 0

  // Clausole WHERE dinamiche per i nuovi filtri
  const extraWhere: string[] = []
  const extraParams: unknown[] = []

  if (filters?.stato_iscrizione === 'attiva') {
    extraWhere.push(
      `EXISTS (SELECT 1 FROM iscrizioni_cliente WHERE cliente_id = c.id AND stato = 'attiva')`
    )
  } else if (filters?.stato_iscrizione === 'scaduta') {
    extraWhere.push(
      `EXISTS (SELECT 1 FROM iscrizioni_cliente WHERE cliente_id = c.id AND stato = 'scaduta')
       AND NOT EXISTS (SELECT 1 FROM iscrizioni_cliente WHERE cliente_id = c.id AND stato = 'attiva')`
    )
  } else if (filters?.stato_iscrizione === 'assente') {
    extraWhere.push(
      `NOT EXISTS (SELECT 1 FROM iscrizioni_cliente WHERE cliente_id = c.id)`
    )
  }

  if (filters?.stato_certificato === 'scaduto') {
    extraWhere.push(
      `cm.data_scadenza IS NOT NULL AND julianday(cm.data_scadenza) < julianday(date('now'))`
    )
  } else if (filters?.stato_certificato === 'in_scadenza') {
    extraWhere.push(
      `cm.data_scadenza IS NOT NULL AND julianday(cm.data_scadenza) - julianday(date('now')) BETWEEN 0 AND ?`
    )
    extraParams.push(giorniPreavvisoCert)
  } else if (filters?.stato_certificato === 'valido') {
    extraWhere.push(
      `cm.data_scadenza IS NOT NULL AND julianday(cm.data_scadenza) - julianday(date('now')) > ?`
    )
    extraParams.push(giorniPreavvisoCert)
  } else if (filters?.stato_certificato === 'mancante') {
    extraWhere.push(`cm.data_scadenza IS NULL`)
  } else if (filters?.stato_certificato === 'da_gestire') {
    // In scadenza (0..giorni) + già scaduti (<0): tutto ciò che richiede rinnovo.
    extraWhere.push(
      `cm.data_scadenza IS NOT NULL AND julianday(cm.data_scadenza) - julianday(date('now')) <= ?`
    )
    extraParams.push(giorniPreavvisoCert)
  }

  if (filters?.tipo_abbonamento_id !== undefined) {
    extraWhere.push(
      `EXISTS (SELECT 1 FROM abbonamenti_cliente WHERE cliente_id = c.id AND tipo_abbonamento_id = ? AND stato = 'attivo')`
    )
    extraParams.push(filters.tipo_abbonamento_id)
  }

  if (filters?.eta === 'minorenne') {
    extraWhere.push(
      `c.data_nascita IS NOT NULL AND date(c.data_nascita) > date('now','-18 years')`
    )
  } else if (filters?.eta === 'maggiorenne') {
    extraWhere.push(
      `c.data_nascita IS NOT NULL AND date(c.data_nascita) <= date('now','-18 years')`
    )
  }

  const extraWhereStr = extraWhere.length > 0 ? `AND ${extraWhere.join(' AND ')}` : ''

  const rows = db
    .prepare(
      `
    SELECT c.*,
      cm.data_scadenza AS cert_scadenza,
      cm.tipo AS cert_tipo,
      ic.stato AS iscrizione_stato,
      ic.data_scadenza AS iscrizione_scadenza,
      COALESCE(ac.cnt, 0) AS abbonamenti_attivi_count,
      ac.elenco AS abbonamenti_attivi_json,
      tut.nome AS tutore_nome, tut.cognome AS tutore_cognome, tut.codice_fiscale AS tutore_cf,
      tut.via AS tutore_via, tut.civico AS tutore_civico, tut.citta AS tutore_citta,
      tut.provincia AS tutore_provincia, tut.cap AS tutore_cap
    FROM clienti c
    LEFT JOIN (
      SELECT cliente_id, data_scadenza, tipo,
        -- certificato attuale = ultimo registrato (vedi getUltimoCertificato)
        ROW_NUMBER() OVER (PARTITION BY cliente_id ORDER BY id DESC) AS rn
      FROM certificati_medici
    ) cm ON cm.cliente_id = c.id AND cm.rn = 1
    LEFT JOIN (
      -- iscrizione da mostrare: l'attiva se c'è, altrimenti la scaduta più recente;
      -- un'invalidata compare solo se il cliente non ne ha altre
      SELECT cliente_id, stato, data_scadenza,
        ROW_NUMBER() OVER (
          PARTITION BY cliente_id
          ORDER BY CASE stato WHEN 'attiva' THEN 0 WHEN 'scaduta' THEN 1 ELSE 2 END,
            data_scadenza DESC, id DESC
        ) AS rn
      FROM iscrizioni_cliente
    ) ic ON ic.cliente_id = c.id AND ic.rn = 1
    LEFT JOIN (
      -- JSON e non testo concatenato: i nomi possono contenere virgole
      SELECT a.cliente_id, COUNT(*) AS cnt,
        json_group_array(json_object('nome', ta.nome, 'colore', ta.colore)) AS elenco
      FROM abbonamenti_cliente a
      JOIN tipi_abbonamento ta ON ta.id = a.tipo_abbonamento_id
      WHERE a.stato = 'attivo'
      GROUP BY a.cliente_id
    ) ac ON ac.cliente_id = c.id
    LEFT JOIN clienti tut ON tut.id = c.tutore_id
    WHERE c.stato = ?
      AND (? IS NULL
        OR c.nome LIKE ? OR c.cognome LIKE ? OR c.codice_fiscale LIKE ?
        OR c.numero_tessera LIKE ?
        OR (c.nome || ' ' || c.cognome) LIKE ?
        OR (c.cognome || ' ' || c.nome) LIKE ?)
      ${extraWhereStr}
    ORDER BY c.cognome COLLATE NOCASE, c.nome COLLATE NOCASE, c.id
    LIMIT ? OFFSET ?
  `
    )
    .all(stato, ...Array<string | null>(7).fill(search), ...extraParams, limit, offset)

  return (rows as (ClienteRow & { abbonamenti_attivi_json: string | null })[]).map(
    ({ abbonamenti_attivi_json, ...cliente }) => ({
      ...cliente,
      abbonamenti_attivi: JSON.parse(abbonamenti_attivi_json ?? '[]') as AbbonamentoAttivoBreve[],
    })
  )
}

export function anonimizzaCliente(id: number): void {
  const db = getDatabase()

  // Legge il record prima di agire: verifica esistenza e stato corrente.
  const existing = db
    .prepare('SELECT stato FROM clienti WHERE id = ?')
    .get(id) as { stato: string } | undefined

  if (!existing) {
    throw new Error('CLIENTE_NOT_FOUND')
  }

  if (existing.stato === 'anonimizzato') {
    throw new Error('CLIENTE_GIA_ANONIMIZZATO')
  }

  const stmt = db.prepare(`
    UPDATE clienti SET
      nome = 'ANONIMIZZATO',
      cognome = 'ANONIMIZZATO',
      codice_fiscale = 'ANON-' || id,
      data_nascita = NULL,
      sesso = NULL,
      comune_nascita = NULL,
      via = NULL,
      civico = NULL,
      citta = NULL,
      provincia = NULL,
      cap = NULL,
      email = NULL,
      telefono = NULL,
      note = NULL,
      tutore_id = NULL,
      stato = 'anonimizzato',
      data_modifica = datetime('now')
    WHERE id = ?
  `)

  const info = stmt.run(id)
  if (info.changes !== 1) {
    throw new Error(`Impossibile anonimizzare il cliente con id ${id}: nessuna riga aggiornata`)
  }
}

/** Insieme di tutti i codici fiscali presenti (maiuscolo), per la deduplica dell'import. */
export function getTuttiCodiciFiscali(): Set<string> {
  const db = getDatabase()
  const rows = db.prepare('SELECT codice_fiscale FROM clienti').all() as {
    codice_fiscale: string
  }[]
  return new Set(rows.map((r) => r.codice_fiscale.toUpperCase()))
}

/** Insieme dei numeri tessera già in uso, per la validazione dell'import. */
export function getTutteTessere(): Set<string> {
  const db = getDatabase()
  const rows = db
    .prepare('SELECT numero_tessera FROM clienti WHERE numero_tessera IS NOT NULL')
    .all() as { numero_tessera: string }[]
  return new Set(rows.map((r) => r.numero_tessera))
}

/**
 * Inserisce in blocco i clienti nuovi in un'unica transazione atomica.
 * La numero_tessera assente viene assegnata automaticamente e progressivamente,
 * evitando collisioni sia con il DB sia con le tessere ESPLICITE presenti nello
 * stesso batch (l'anteprima riserva solo queste ultime).
 * Restituisce il numero di clienti inseriti. In caso di violazione di vincolo
 * l'intera transazione viene annullata (nessun inserimento parziale).
 */
export function importClienti(nuovi: CreateClienteInput[]): number {
  const db = getDatabase()

  const insert = db.prepare(`
    INSERT INTO clienti (
      numero_tessera, nome, cognome, codice_fiscale,
      data_nascita, sesso, comune_nascita,
      via, civico, citta, provincia, cap,
      email, telefono, note
    ) VALUES (
      @numero_tessera, @nome, @cognome, @codice_fiscale,
      @data_nascita, @sesso, @comune_nascita,
      @via, @civico, @citta, @provincia, @cap,
      @email, @telefono, @note
    )
  `)

  // Tessere già occupate: quelle esistenti a DB + quelle esplicite del batch.
  const occupate = getTutteTessere()
  for (const c of nuovi) {
    if (c.numero_tessera) occupate.add(c.numero_tessera)
  }
  let prossimo = parseInt(getNextNumeroTessera(), 10)

  function prossimaTesseraLibera(): string {
    while (occupate.has(String(prossimo))) {
      prossimo++
    }
    const tessera = String(prossimo)
    occupate.add(tessera)
    prossimo++
    return tessera
  }

  const esegui = db.transaction((righe: CreateClienteInput[]): number => {
    let inseriti = 0
    for (const c of righe) {
      insert.run({
        numero_tessera: c.numero_tessera ?? prossimaTesseraLibera(),
        nome: c.nome,
        cognome: c.cognome,
        codice_fiscale: c.codice_fiscale,
        data_nascita: c.data_nascita ?? null,
        sesso: c.sesso ?? null,
        comune_nascita: c.comune_nascita ?? null,
        via: c.via ?? null,
        civico: c.civico ?? null,
        citta: c.citta ?? null,
        provincia: c.provincia ?? null,
        cap: c.cap ?? null,
        email: c.email ?? null,
        telefono: c.telefono ?? null,
        note: c.note ?? null,
      })
      inseriti++
    }
    return inseriti
  })

  return esegui(nuovi)
}

/** Numero di clienti con stato 'attivo' (totale della pagina Clienti). */
export function contaClientiAttivi(): number {
  const db = getDatabase()
  const row = db
    .prepare(`SELECT COUNT(*) AS n FROM clienti WHERE stato = 'attivo'`)
    .get() as { n: number }
  return row.n
}
