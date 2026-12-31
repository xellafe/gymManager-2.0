import { getDatabase } from './database'
import { isMinorenne } from '../domain/cliente'
import { validaNumerazione } from '../domain/numerazione'
import type { ImpostazioniAttivitaSnapshot } from '../domain/ricevuta'
import type {
  RicevutaRow,
  RigaRicevutaRow,
  RicevutaConRighe,
  VocePagabile,
  RicevutaFilters,
  CreaRicevutaInput,
  CreaRigaInput,
  NumerazioneAnno,
  VoceNumerazione
} from '../../types/shared'

// Re-esporta per chi importa dal repository (pattern esistente nel progetto)
export type { RicevutaRow, RigaRicevutaRow, RicevutaConRighe, VocePagabile, RicevutaFilters }

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Numero dell'ultima ricevuta emessa per ogni anno, annullate comprese (nessun buco). */
function ultimiEmessiPerAnno(): Map<number, number> {
  const righe = getDatabase()
    .prepare('SELECT anno, MAX(numero) AS massimo FROM ricevute GROUP BY anno')
    .all() as { anno: number; massimo: number }[]
  return new Map(righe.map((r) => [r.anno, r.massimo]))
}

/** Recupera le righe di una ricevuta. */
function getRighe(ricevutaId: number): RigaRicevutaRow[] {
  const db = getDatabase()
  return db
    .prepare('SELECT * FROM righe_ricevuta WHERE ricevuta_id = ? ORDER BY ordine ASC, id ASC')
    .all(ricevutaId) as RigaRicevutaRow[]
}

// ── Funzioni esportate ────────────────────────────────────────────────────────

/**
 * Numerazione per anno: anno corrente, anni con ricevute e anni impostati,
 * dal più recente.
 */
export function leggiNumerazione(): NumerazioneAnno[] {
  const impostati = new Map(
    (
      getDatabase()
        .prepare('SELECT anno, ultimo_numero FROM numerazione_ricevute')
        .all() as VoceNumerazione[]
    ).map((v) => [v.anno, v.ultimo_numero])
  )
  const emessi = ultimiEmessiPerAnno()
  const anni = new Set([new Date().getFullYear(), ...emessi.keys(), ...impostati.keys()])

  return [...anni]
    .sort((a, b) => b - a)
    .map((anno) => {
      const ultimo_emesso = emessi.get(anno) ?? 0
      return {
        anno,
        ultimo_numero: Math.max(impostati.get(anno) ?? 0, ultimo_emesso),
        ultimo_emesso
      }
    })
}

/**
 * Sostituisce l'intero elenco dei valori impostati, in una transazione: con una
 * sola voce non valida non cambia nulla. Il controllo sulle ricevute emesse sta
 * nella stessa transazione. Le ricevute già emesse non si toccano.
 */
export function salvaNumerazione(voci: VoceNumerazione[]): NumerazioneAnno[] {
  const db = getDatabase()
  const esegui = db.transaction(() => {
    validaNumerazione(voci, ultimiEmessiPerAnno())
    db.prepare('DELETE FROM numerazione_ricevute').run()
    const inserisci = db.prepare(
      'INSERT INTO numerazione_ricevute (anno, ultimo_numero) VALUES (?, ?)'
    )
    for (const voce of voci) {
      inserisci.run(voce.anno, voce.ultimo_numero)
    }
  })
  esegui.immediate()
  return leggiNumerazione()
}

/**
 * Crea una nuova ricevuta.
 * Invariante 6: il numero progressivo è assegnato in transazione atomica.
 * Si copiano sulla ricevuta l'intestatario e, se passati, i dati dell'attività e la dicitura
 * effettiva, così il PDF riscaricato resta identico. Lo stato di pagamento delle voci non
 * cambia (invariante 5: ricevuta e pagamento disaccoppiati).
 */
export function creaRicevuta(
  input: CreaRicevutaInput,
  attivita?: ImpostazioniAttivitaSnapshot
): RicevutaConRighe {
  const db = getDatabase()

  // Legge il cliente per lo snapshot intestatario
  const cliente = db
    .prepare(
      'SELECT id, nome, cognome, codice_fiscale, data_nascita, stato, via, civico, citta, provincia, cap, tutore_id' +
        ' FROM clienti WHERE id = ?'
    )
    .get(input.clienteId) as
    | {
        id: number
        stato: 'attivo' | 'anonimizzato'
        nome: string
        cognome: string
        codice_fiscale: string
        data_nascita: string | null
        via: string | null
        civico: string | null
        citta: string | null
        provincia: string | null
        cap: string | null
        tutore_id: number | null
      }
    | undefined

  if (!cliente) {
    throw new Error('CLIENTE_NOT_FOUND')
  }

  // A10: nessuna nuova emissione a clienti anonimizzati (invariante 7).
  if (cliente.stato !== 'attivo') {
    throw new Error('CLIENTE_ANONIMIZZATO')
  }

  // A9: almeno una riga
  if (!input.righe || input.righe.length === 0) {
    throw new Error('RICEVUTA_SENZA_RIGHE')
  }

  // A9: ogni riga con riferimento a iscrizione/abbonamento deve appartenere a questo cliente.
  // Le righe di tipo 'libera' non hanno un riferimento strutturato: anche se riferimentoId
  // fosse impostato, non corrisponde a un'entità validabile e viene ignorato.
  const checkIscrizione = db.prepare(
    'SELECT 1 FROM iscrizioni_cliente WHERE id = ? AND cliente_id = ?'
  )
  const checkAbbonamento = db.prepare(
    'SELECT 1 FROM abbonamenti_cliente WHERE id = ? AND cliente_id = ?'
  )
  for (const riga of input.righe) {
    if (riga.riferimentoId == null) continue
    if (riga.tipo === 'iscrizione') {
      if (!checkIscrizione.get(riga.riferimentoId, input.clienteId)) {
        throw new Error('RIFERIMENTO_NON_VALIDO')
      }
    } else if (riga.tipo === 'abbonamento') {
      if (!checkAbbonamento.get(riga.riferimentoId, input.clienteId)) {
        throw new Error('RIFERIMENTO_NON_VALIDO')
      }
    }
  }

  // B7: il tutore è intestatario solo se il cliente è minorenne e ha un tutore_id collegato.
  const minorenne = isMinorenne(cliente.data_nascita ?? null)

  // B7: per un minore l'emissione richiede un tutore collegato.
  if (minorenne && cliente.tutore_id == null) {
    throw new Error('TUTORE_RICHIESTO')
  }

  const haTutore = minorenne && cliente.tutore_id != null

  // Risolve i dati del tutore via FK se necessario
  const tutoreRow = haTutore
    ? (db
        .prepare(
          'SELECT nome, cognome, codice_fiscale, via, civico, citta, provincia, cap FROM clienti WHERE id = ?'
        )
        .get(cliente.tutore_id) as {
        nome: string
        cognome: string
        codice_fiscale: string
        via: string | null
        civico: string | null
        citta: string | null
        provincia: string | null
        cap: string | null
      } | undefined)
    : undefined

  const intestatarioNome = haTutore ? (tutoreRow?.nome ?? '') : cliente.nome
  const intestatarioCognome = haTutore ? (tutoreRow?.cognome ?? '') : cliente.cognome
  const intestatarioCf = haTutore ? (tutoreRow?.codice_fiscale ?? '') : cliente.codice_fiscale
  const intestatarioVia = haTutore ? (tutoreRow?.via ?? null) : cliente.via
  const intestatarioCivico = haTutore ? (tutoreRow?.civico ?? null) : cliente.civico
  const intestatarioCitta = haTutore ? (tutoreRow?.citta ?? null) : cliente.citta
  const intestatarioProvincia = haTutore ? (tutoreRow?.provincia ?? null) : cliente.provincia
  const intestatarioCap = haTutore ? (tutoreRow?.cap ?? null) : cliente.cap

  // Tutore nella ricevuta: solo se il cliente è minore con tutore collegato
  const tutoreNome = haTutore ? (tutoreRow?.nome ?? null) : null
  const tutoreCognome = haTutore ? (tutoreRow?.cognome ?? null) : null
  const tutoreCf = haTutore ? (tutoreRow?.codice_fiscale ?? null) : null
  // CF del minore assistito: serve per la dicitura "Tutore di [CF minore]"
  const assistitoCf = haTutore ? cliente.codice_fiscale : null

  // Anno della data di emissione scelta dall'utente
  const anno = parseInt(input.dataEmissione.substring(0, 4), 10)

  // Calcola totale
  const totale = input.righe.reduce((sum, r) => sum + r.prezzo, 0)

  let ricevutaId!: number

  const esegui = db.transaction(() => {
    // Invariante 6: numero progressivo per anno della data di emissione. Segue il maggiore
    // tra il valore impostato per quell'anno e l'ultima emessa; senza nessuno dei due, 1.
    const { impostato, emesso } = db
      .prepare(
        `SELECT
          (SELECT ultimo_numero FROM numerazione_ricevute WHERE anno = @anno) AS impostato,
          (SELECT MAX(numero) FROM ricevute WHERE anno = @anno) AS emesso`
      )
      .get({ anno }) as { impostato: number | null; emesso: number | null }
    const numero = Math.max(impostato ?? 0, emesso ?? 0) + 1

    // Inserisce la ricevuta
    const info = db
      .prepare(
        `INSERT INTO ricevute (
          numero, anno, data_emissione, cliente_id,
          intestatario_nome, intestatario_cognome, intestatario_cf,
          intestatario_via, intestatario_civico, intestatario_citta,
          intestatario_provincia, intestatario_cap,
          tutore_nome, tutore_cognome, tutore_cf, assistito_cf,
          totale, metodo_pagamento, stato_pagamento,
          dicitura_pie, stato,
          attivita_ragione_sociale, attivita_indirizzo, attivita_cf_piva, attivita_logo
        ) VALUES (
          @numero, @anno, @data_emissione, @cliente_id,
          @intestatario_nome, @intestatario_cognome, @intestatario_cf,
          @intestatario_via, @intestatario_civico, @intestatario_citta,
          @intestatario_provincia, @intestatario_cap,
          @tutore_nome, @tutore_cognome, @tutore_cf, @assistito_cf,
          @totale, @metodo_pagamento, @stato_pagamento,
          @dicitura_pie, 'emessa',
          @attivita_ragione_sociale, @attivita_indirizzo, @attivita_cf_piva, @attivita_logo
        )`
      )
      .run({
        numero,
        anno,
        data_emissione: input.dataEmissione,
        cliente_id: input.clienteId,
        intestatario_nome: intestatarioNome,
        intestatario_cognome: intestatarioCognome,
        intestatario_cf: intestatarioCf,
        intestatario_via: intestatarioVia,
        intestatario_civico: intestatarioCivico,
        intestatario_citta: intestatarioCitta,
        intestatario_provincia: intestatarioProvincia,
        intestatario_cap: intestatarioCap,
        tutore_nome: tutoreNome,
        tutore_cognome: tutoreCognome,
        tutore_cf: tutoreCf,
        assistito_cf: assistitoCf,
        totale,
        metodo_pagamento: input.metodo_pagamento,
        stato_pagamento: input.stato_pagamento,
        // Dicitura effettiva al momento dell'emissione: quella scelta, altrimenti la predefinita
        dicitura_pie: input.dictPie ?? (attivita?.dicitura_pie_default || null),
        attivita_ragione_sociale: attivita?.ragione_sociale ?? null,
        attivita_indirizzo: attivita?.indirizzo ?? null,
        attivita_cf_piva: attivita?.codice_fiscale_piva ?? null,
        attivita_logo: attivita?.logo_base64 ?? null
      })

    ricevutaId = info.lastInsertRowid as number

    // Inserisce le righe (lo stato di pagamento delle voci non si tocca: invariante 5)
    const insertRiga = db.prepare(
      `INSERT INTO righe_ricevuta (
        ricevuta_id, tipo, riferimento_id,
        descrizione, data_inizio, data_fine, prezzo, ordine
      ) VALUES (
        @ricevuta_id, @tipo, @riferimento_id,
        @descrizione, @data_inizio, @data_fine, @prezzo, @ordine
      )`
    )

    input.righe.forEach((riga: CreaRigaInput, idx: number) => {
      insertRiga.run({
        ricevuta_id: ricevutaId,
        tipo: riga.tipo,
        riferimento_id: riga.riferimentoId ?? null,
        descrizione: riga.descrizione,
        data_inizio: riga.dataInizio ?? null,
        data_fine: riga.dataFine ?? null,
        prezzo: riga.prezzo,
        ordine: idx
      })
    })
  })

  esegui.immediate()

  const ricevuta = getRicevuta(ricevutaId)
  if (!ricevuta) {
    throw new Error('Errore durante la creazione della ricevuta: record non trovato dopo INSERT')
  }
  return ricevuta
}

/**
 * Restituisce una ricevuta con le sue righe, o null se non trovata.
 */
export function getRicevuta(id: number): RicevutaConRighe | null {
  const db = getDatabase()
  const row = db.prepare('SELECT * FROM ricevute WHERE id = ?').get(id) as RicevutaRow | undefined
  if (!row) return null
  return { ...row, righe: getRighe(id) }
}

/**
 * Restituisce la lista delle ricevute con filtri opzionali.
 */
export function listRicevute(filters?: RicevutaFilters): RicevutaRow[] {
  const db = getDatabase()

  const conditions: string[] = []
  const params: unknown[] = []

  if (filters?.anno != null) {
    conditions.push('anno = ?')
    params.push(filters.anno)
  }
  if (filters?.stato != null) {
    conditions.push('stato = ?')
    params.push(filters.stato)
  }
  if (filters?.clienteId != null) {
    conditions.push('cliente_id = ?')
    params.push(filters.clienteId)
  }
  // Nota (A15b, vedi OPEN-QUESTIONS): la ricerca per numero non vincola l'anno.
  // In pratica la UI passa sempre filters.anno (ANDato sotto), quindi il caso cross-anno è latente.
  if (filters?.search != null && filters.search.trim() !== '') {
    const term = filters.search.trim()
    const numTerm = parseInt(term, 10)
    if (!isNaN(numTerm)) {
      conditions.push(
        `(numero = ? OR LOWER(intestatario_nome || ' ' || intestatario_cognome) LIKE ?)`
      )
      params.push(numTerm, `%${term.toLowerCase()}%`)
    } else {
      conditions.push(`LOWER(intestatario_nome || ' ' || intestatario_cognome) LIKE ?`)
      params.push(`%${term.toLowerCase()}%`)
    }
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
  const sql = `SELECT * FROM ricevute ${where} ORDER BY anno DESC, numero DESC`

  return db.prepare(sql).all(...params) as RicevutaRow[]
}

/**
 * Annulla una ricevuta.
 * Invariante 5: imposta stato='annullata', non elimina nulla, il numero rimane invariato.
 * Le voci coperte tornano fatturabili (getVociPagabili considera solo le ricevute emesse);
 * il loro stato di pagamento non cambia.
 */
export function annullaRicevuta(id: number): RicevutaRow {
  const db = getDatabase()

  const ricevuta = db.prepare('SELECT * FROM ricevute WHERE id = ?').get(id) as
    | RicevutaRow
    | undefined
  if (!ricevuta) {
    throw new Error(`Ricevuta con id ${id} non trovata`)
  }
  if (ricevuta.stato === 'annullata') {
    throw new Error('RICEVUTA_GIA_ANNULLATA')
  }

  const esegui = db.transaction(() => {
    db.prepare(
      `UPDATE ricevute
       SET stato = 'annullata', data_annullamento = datetime('now', 'localtime')
       WHERE id = ?`
    ).run(id)
  })

  esegui()

  return db.prepare('SELECT * FROM ricevute WHERE id = ?').get(id) as RicevutaRow
}

/**
 * Copia i dati dell'attività su una ricevuta che non li ha ancora (emessa prima della
 * migrazione 009). Tocca solo colonne NULL: una volta salvati, i dati non cambiano più.
 */
export function salvaDatiAttivitaSeMancanti(id: number, attivita: ImpostazioniAttivitaSnapshot): void {
  const db = getDatabase()
  db.prepare(
    `UPDATE ricevute
     SET attivita_ragione_sociale = @ragione_sociale,
         attivita_indirizzo = @indirizzo,
         attivita_cf_piva = @cf_piva,
         attivita_logo = @logo,
         -- prima la dicitura NULL voleva dire "usa la predefinita": la si fissa ora
         dicitura_pie = COALESCE(dicitura_pie, @dicitura)
     WHERE id = @id AND attivita_ragione_sociale IS NULL`
  ).run({
    id,
    ragione_sociale: attivita.ragione_sociale,
    indirizzo: attivita.indirizzo,
    cf_piva: attivita.codice_fiscale_piva,
    logo: attivita.logo_base64 ?? null,
    dicitura: attivita.dicitura_pie_default || null
  })
}

/**
 * Restituisce la lista degli anni per cui esistono ricevute, in ordine decrescente.
 */
export function listAnniRicevute(): number[] {
  const db = getDatabase()
  const rows = db
    .prepare('SELECT DISTINCT anno FROM ricevute ORDER BY anno DESC')
    .all() as Array<{ anno: number }>
  return rows.map((r) => r.anno)
}

/**
 * Restituisce le voci fatturabili di un cliente: iscrizioni e abbonamenti
 * non invalidati e non già coperti da una ricevuta emessa.
 * Il pagamento (stato_pagamento) è indipendente dall'eleggibilità.
 */
export function getVociPagabili(clienteId: number): VocePagabile[] {
  const db = getDatabase()

  const iscrizioni = db
    .prepare(
      `SELECT
        ic.id AS riferimentoId,
        'iscrizione' AS tipo,
        ti.nome AS descrizione,
        ic.data_inizio AS dataInizio,
        ic.data_scadenza AS dataFine,
        ic.prezzo,
        ic.stato_pagamento
      FROM iscrizioni_cliente ic
      JOIN tipi_iscrizione ti ON ti.id = ic.tipo_iscrizione_id
      WHERE ic.cliente_id = ?
        AND ic.stato != 'invalidata'
        AND NOT EXISTS (
          SELECT 1 FROM righe_ricevuta rr
          JOIN ricevute r ON r.id = rr.ricevuta_id
          WHERE rr.tipo = 'iscrizione'
            AND rr.riferimento_id = ic.id
            AND r.stato = 'emessa'
        )`
    )
    .all(clienteId) as VocePagabile[]

  const abbonamenti = db
    .prepare(
      `SELECT
        ac.id AS riferimentoId,
        'abbonamento' AS tipo,
        ta.nome AS descrizione,
        ac.data_inizio AS dataInizio,
        ac.data_scadenza AS dataFine,
        ac.prezzo,
        ac.stato_pagamento
      FROM abbonamenti_cliente ac
      JOIN tipi_abbonamento ta ON ta.id = ac.tipo_abbonamento_id
      WHERE ac.cliente_id = ?
        AND ac.stato != 'invalidato'
        AND NOT EXISTS (
          SELECT 1 FROM righe_ricevuta rr
          JOIN ricevute r ON r.id = rr.ricevuta_id
          WHERE rr.tipo = 'abbonamento'
            AND rr.riferimento_id = ac.id
            AND r.stato = 'emessa'
        )`
    )
    .all(clienteId) as VocePagabile[]

  return [...iscrizioni, ...abbonamenti]
}

/**
 * Aggiorna lo stato di pagamento di un'iscrizione cliente.
 */
export function setStatoPagamentoIscrizione(id: number, stato: 'pagato' | 'da_incassare'): void {
  const db = getDatabase()
  db.prepare(
    `UPDATE iscrizioni_cliente
     SET stato_pagamento = @stato,
         -- La data resta quella del primo pagamento; torna nulla se la voce torna da incassare
         data_pagamento = CASE WHEN @stato = 'pagato' THEN COALESCE(data_pagamento, date('now', 'localtime')) END,
         data_modifica = datetime('now')
     WHERE id = @id`
  ).run({ stato, id })
}

/**
 * Aggiorna lo stato di pagamento di un abbonamento cliente.
 */
export function setStatoPagamentoAbbonamento(id: number, stato: 'pagato' | 'da_incassare'): void {
  const db = getDatabase()
  db.prepare(
    `UPDATE abbonamenti_cliente
     SET stato_pagamento = @stato,
         -- La data resta quella del primo pagamento; torna nulla se la voce torna da incassare
         data_pagamento = CASE WHEN @stato = 'pagato' THEN COALESCE(data_pagamento, date('now', 'localtime')) END,
         data_modifica = datetime('now')
     WHERE id = @id`
  ).run({ stato, id })
}
