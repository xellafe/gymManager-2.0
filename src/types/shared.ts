/**
 * Tipi condivisi tra main process, preload e renderer.
 * Nessuna dipendenza da Node o da Electron deve essere presente qui.
 */

export interface AppSettings {
  theme: 'light' | 'dark' | 'system'
  language: string
  primaryColor: string
  /** Giorni di anticipo per la segnalazione "in scadenza" dei certificati medici. */
  expiry_warning_days_certificates: number
  /** Giorni di anticipo per la segnalazione "in scadenza" delle iscrizioni. */
  expiry_warning_days_memberships: number
  /** Giorni di anticipo per la segnalazione "in scadenza" degli abbonamenti. */
  expiry_warning_days_subscriptions: number
  /** Testo default a piè di ricevuta (modificabile per singola ricevuta). */
  dicitura_pie: string
  /** Widget visibili nella dashboard (es. ['indicatori','scadenze','incassi','abbonamenti','tesseramenti']). */
  dashboard_widgets: string[]
  /** Ragione sociale dell'attività (usata nelle ricevute). */
  ragione_sociale: string
  /** Indirizzo dell'attività (usato nelle ricevute). */
  indirizzo_attivita: string
  /** Codice fiscale o Partita IVA dell'attività (usato nelle ricevute). */
  codice_fiscale_piva: string
  /** Logo dell'attività in formato data URL base64 (es. '' se non impostato). */
  logo_base64: string
  /** Esegui backup automatico alla chiusura dell'app. */
  backup_on_close: boolean
  /** Cartella di destinazione dei backup locali; vuoto = cartella predefinita (userData/backups). */
  backup_dir: string
  /** Abilita il backup periodico automatico mentre l'app è aperta. */
  backup_periodic_enabled: boolean
  /** Intervallo del backup periodico, in ore (1–168). */
  backup_periodic_hours: number
  /** Numero di backup da conservare nella cartella (rotazione, 1–100). */
  backup_retention: number
  /** Cartella in cui si apre «Salva con nome» delle ricevute; vuoto = nessuna (percorso locale, non sincronizzato). */
  receipt_download_dir: string
  /** Ultima cartella in cui è stata salvata una ricevuta; scritta solo dal main (percorso locale, non sincronizzato). */
  receipt_last_dir: string
  /** Ultima versione dell'app di cui l'utente ha visto le novità; scritta solo dal main (locale, non sincronizzata). */
  last_seen_version: string
  /** Mostra i caratteri del PIN mentre si digita; locale al PC (non sincronizzata), leggibile a DB chiuso. */
  pin_visibile: boolean
}

// ── Changelog ─────────────────────────────────────────────────────────────────

export interface SegmentoChangelog {
  tipo: 'testo' | 'grassetto' | 'corsivo' | 'codice'
  testo: string
}

export type TipoBloccoChangelog = 'titolo' | 'voce' | 'paragrafo'

export interface BloccoChangelog {
  tipo: TipoBloccoChangelog
  segmenti: SegmentoChangelog[]
}

export interface VoceChangelog {
  versione: string
  /** gg/mm/aaaa oppure '' se assente. */
  data: string
  blocchi: BloccoChangelog[]
}

/** `recupero`: DB aperto con la chiave di recupero, in attesa della nuova master password. */
export type DbState = 'firstRun' | 'locked' | 'ready' | 'recupero'

// ── Sblocco alternativo (chiave di recupero, PIN) ─────────────────────────────

/**
 * Slot di sblocco: la chiave SQLCipher cifrata con una KEK derivata (scrypt) da un segreto
 * (chiave di recupero normalizzata o PIN). Ogni campo cifrato è `iv|tag|ciphertext` in base64.
 */
export interface SlotSblocco {
  versione: 1
  /** Salt scrypt (16 byte, base64). */
  salt: string
  /** AES-256-GCM(KEK, dbKey). */
  dbKeyCifrata: string
  /** AES-256-GCM(dbKey, KEK): permette di ricifrare lo slot quando cambia dbKey. */
  kekCifrata: string
}

/** Stato dei metodi di sblocco alternativi (leggibile anche a DB chiuso). */
export interface StatoSblocco {
  recuperoAttivo: boolean
  pinAttivo: boolean
  /** ISO datetime di fine blocco del PIN, `null` se non bloccato. */
  pinBloccatoFino: string | null
  /** false se il sistema non offre la cifratura locale (safeStorage). */
  pinDisponibile: boolean
}

export type EsitoSbloccoPin =
  | { esito: 'ok' }
  | { esito: 'errato'; bloccatoFino: string | null }
  | { esito: 'bloccato'; bloccatoFino: string }
  | { esito: 'disattivato' }

/** Credenziale per aprire un backup: master password oppure chiave di recupero. */
export type CredenzialiRipristino = { password: string } | { chiaveRecupero: string }

// ── Tipi di dominio ───────────────────────────────────────────────────────────

export type StatoCertificato = 'valido' | 'in_scadenza' | 'scaduto'

export interface ComuneInfo {
  nome: string
  codiceCatastale: string
  sigla: string
  provincia: string
}

export type { ValidationResult, ValidationError } from '../main/domain/cliente'
export type { CertificatoConStato } from '../main/domain/certificato-medico'

// ── Clienti ──────────────────────────────────────────────────────────────────

/** Abbonamento attivo come serve all'elenco clienti. */
export interface AbbonamentoAttivoBreve {
  nome: string
  colore: string | null
}

/** Riflette la riga della tabella `clienti`. */
export interface ClienteRow {
  id: number
  numero_tessera: string | null
  nome: string
  cognome: string
  codice_fiscale: string
  data_nascita: string | null
  sesso: string | null
  comune_nascita: string | null
  via: string | null
  civico: string | null
  citta: string | null
  provincia: string | null
  cap: string | null
  email: string | null
  telefono: string | null
  note: string | null
  /** FK al cliente-tutore (per i minori). */
  tutore_id: number | null
  /** Campi tutore DERIVATI via JOIN dal cliente-tutore (read-only, null se nessun tutore). */
  tutore_nome: string | null
  tutore_cognome: string | null
  tutore_cf: string | null
  tutore_via: string | null
  tutore_civico: string | null
  tutore_citta: string | null
  tutore_provincia: string | null
  tutore_cap: string | null
  stato: 'attivo' | 'anonimizzato'
  data_inserimento: string
  data_modifica: string
  /** Campi aggiuntivi dalla JOIN con certificati_medici in listClienti */
  cert_scadenza?: string | null
  cert_tipo?: string | null
  /** Stato dell'iscrizione più recente: l'attiva se c'è, altrimenti l'ultima scaduta (null se mai iscritto) */
  iscrizione_stato?: 'attiva' | 'scaduta' | 'invalidata' | null
  /** Data di scadenza di quella iscrizione (null se assente) */
  iscrizione_scadenza?: string | null
  /** Numero di abbonamenti attivi */
  abbonamenti_attivi_count?: number | null
  /** Nome e colore del tipo di ogni abbonamento attivo (vuoto se nessuno) */
  abbonamenti_attivi?: AbbonamentoAttivoBreve[]
}

/** Dati in ingresso per la creazione di un cliente. */
export interface CreateClienteInput {
  numero_tessera?: string
  nome: string
  cognome: string
  codice_fiscale: string
  data_nascita?: string | null
  sesso?: string | null
  comune_nascita?: string | null
  via?: string | null
  civico?: string | null
  citta?: string | null
  provincia?: string | null
  cap?: string | null
  email?: string | null
  telefono?: string | null
  note?: string | null
  /** FK al cliente-tutore (per i minori). */
  tutore_id?: number | null
}

/** Dati aggiornabili di un cliente (tutti i campi opzionali). */
export type UpdateClienteInput = Partial<CreateClienteInput>

/** Filtri per la lista clienti. */
export interface ClientiFilters {
  search?: string
  stato?: 'attivo' | 'anonimizzato'
  stato_iscrizione?: 'attiva' | 'scaduta' | 'assente'
  stato_certificato?: 'valido' | 'in_scadenza' | 'scaduto' | 'da_gestire' | 'mancante'
  tipo_abbonamento_id?: number
  /** Filtro per fascia d'età (minorenne/maggiorenne); i clienti senza data di nascita sono esclusi. */
  eta?: 'minorenne' | 'maggiorenne'
  limit?: number
  offset?: number
}

// ── Import clienti da CSV ───────────────────────────────────────────────────────

/** Esito della singola riga di un import CSV. */
export interface ImportRowResult {
  /** Numero di riga 1-based nel file (intestazione = riga 1). */
  riga: number
  esito: 'nuovo' | 'duplicato' | 'errore'
  /** CF normalizzato (maiuscolo, trim); null se la cella era vuota. */
  cf: string | null
  /** Popolato solo quando esito === 'nuovo'. */
  cliente?: CreateClienteInput
  /** Codice motivo stabile, presente per 'duplicato' ed 'errore'; chiave i18n sotto `clienti.import.motivi`. */
  motivo?: string
  /** Parametri di interpolazione per il messaggio i18n associato a `motivo`. */
  motivoParams?: Record<string, string | number>
}

/** Anteprima dell'import: conteggi + esito per riga. Nessuna scrittura effettuata. */
export interface ImportPreview {
  totali: number
  nuovi: number
  duplicati: number
  errori: number
  righe: ImportRowResult[]
}

/** Report finale dopo la scrittura. */
export interface ImportReport {
  importati: number
  saltati: number
  errori: number
}

// ── Certificati medici ────────────────────────────────────────────────────────

/** Riflette la riga della tabella `certificati_medici`. */
export interface CertificatoRow {
  id: number
  cliente_id: number
  tipo: string
  data_scadenza: string
  data_inserimento: string
}

/** Dati in ingresso per l'aggiunta di un certificato. */
export interface CreateCertificatoInput {
  cliente_id: number
  tipo: string
  data_scadenza: string
}

// ── Catalogo tipi ─────────────────────────────────────────────────────────────

export interface TipoIscrizioneRow {
  id: number
  nome: string
  descrizione: string | null
  durata_mesi: number
  prezzo_default: number
  stato: 'attivo' | 'non_valido'
  data_inserimento: string
  data_modifica: string
  /** Numero di clienti a cui il tipo è assegnato (storico incluso). 0 ⇒ eliminabile. */
  assegnati_count: number
}

export interface TipoAbbonamentoRow {
  id: number
  nome: string
  descrizione: string | null
  durata_mesi: number
  prezzo_default: number
  categoria: string | null
  colore: string
  stato: 'attivo' | 'non_valido'
  data_inserimento: string
  data_modifica: string
  /** Numero di clienti a cui il tipo è assegnato (storico incluso). 0 ⇒ eliminabile. */
  assegnati_count: number
}

export interface CreateTipoIscrizioneInput {
  nome: string
  descrizione?: string
  durata_mesi: number
  prezzo_default: number
}

export type UpdateTipoIscrizioneInput = Partial<CreateTipoIscrizioneInput> & {
  stato?: 'attivo' | 'non_valido'
}

export interface CreateTipoAbbonamentoInput {
  nome: string
  descrizione?: string
  durata_mesi: number
  prezzo_default: number
  categoria?: string
  colore?: string
}

export type UpdateTipoAbbonamentoInput = Partial<CreateTipoAbbonamentoInput> & {
  stato?: 'attivo' | 'non_valido'
}

// ── Associazioni cliente ──────────────────────────────────────────────────────

export interface IscrizioneClienteRow {
  id: number
  cliente_id: number
  tipo_iscrizione_id: number
  data_inizio: string
  data_scadenza: string
  prezzo: number
  stato_pagamento: 'pagato' | 'da_incassare'
  /** Giorno (AAAA-MM-GG) in cui la voce è stata segnata pagata; null se da incassare */
  data_pagamento: string | null
  metodo_pagamento: string | null
  stato: 'attiva' | 'scaduta' | 'invalidata'
  note: string | null
  data_inserimento: string
  data_modifica: string
}

export interface AbbonamentoClienteRow {
  id: number
  cliente_id: number
  tipo_abbonamento_id: number
  data_inizio: string
  data_scadenza: string
  prezzo: number
  stato_pagamento: 'pagato' | 'da_incassare'
  /** Giorno (AAAA-MM-GG) in cui la voce è stata segnata pagata; null se da incassare */
  data_pagamento: string | null
  metodo_pagamento: string | null
  stato: 'attivo' | 'scaduto' | 'invalidato'
  note: string | null
  data_inserimento: string
  data_modifica: string
}

export interface AssegnaIscrizioneInput {
  cliente_id: number
  tipo_iscrizione_id: number
  data_inizio: string
  data_scadenza: string
  prezzo: number
  stato_pagamento: 'pagato' | 'da_incassare'
  metodo_pagamento?: string
  note?: string
}

export interface AssegnaAbbonamentoInput {
  cliente_id: number
  tipo_abbonamento_id: number
  data_inizio: string
  data_scadenza: string
  prezzo: number
  stato_pagamento: 'pagato' | 'da_incassare'
  metodo_pagamento?: string
  note?: string
}

// ── Ricevute ──────────────────────────────────────────────────────────────────

/** Riflette la riga della tabella `ricevute`. */
export interface RicevutaRow {
  id: number
  numero: number
  anno: number
  data_emissione: string
  cliente_id: number
  intestatario_nome: string
  intestatario_cognome: string
  intestatario_cf: string
  intestatario_via: string | null
  intestatario_civico: string | null
  intestatario_citta: string | null
  intestatario_provincia: string | null
  intestatario_cap: string | null
  tutore_nome: string | null
  tutore_cognome: string | null
  tutore_cf: string | null
  /** CF del minore assistito; valorizzato solo quando intestatario è un tutore. */
  assistito_cf: string | null
  totale: number
  metodo_pagamento: string
  stato_pagamento: 'pagato' | 'da_incassare'
  dicitura_pie: string | null
  stato: 'emessa' | 'annullata'
  data_annullamento: string | null
  data_emissione_sistema: string
  /**
   * Dati dell'attività copiati all'emissione: il PDF riscaricato resta identico anche se le
   * impostazioni cambiano. NULL sulle ricevute precedenti finché non se ne genera il PDF.
   */
  attivita_ragione_sociale: string | null
  attivita_indirizzo: string | null
  attivita_cf_piva: string | null
  attivita_logo: string | null
}

/** Riflette la riga della tabella `righe_ricevuta`. */
export interface RigaRicevutaRow {
  id: number
  ricevuta_id: number
  /** 'iscrizione' | 'abbonamento' | 'libera' */
  tipo: string
  riferimento_id: number | null
  descrizione: string
  data_inizio: string | null
  data_fine: string | null
  prezzo: number
  ordine: number
}

/** Ricevuta con le proprie righe, usata per la generazione PDF. */
export interface RicevutaConRighe extends RicevutaRow {
  righe: RigaRicevutaRow[]
}

/** Voce pagabile (iscrizione o abbonamento da incassare) esposta nella schermata di emissione. */
export interface VocePagabile {
  tipo: 'iscrizione' | 'abbonamento'
  riferimentoId: number
  descrizione: string
  dataInizio: string
  dataFine: string
  prezzo: number
  stato_pagamento: 'pagato' | 'da_incassare'
}

/** Filtri per la lista ricevute. */
export interface RicevutaFilters {
  anno?: number
  stato?: string
  clienteId?: number
  search?: string
}

/** Singola riga nella creazione di una ricevuta. */
export interface CreaRigaInput {
  tipo: 'iscrizione' | 'abbonamento' | 'libera'
  riferimentoId?: number
  descrizione: string
  dataInizio?: string
  dataFine?: string
  prezzo: number
}

/** Dati in ingresso per la creazione di una ricevuta. */
export interface CreaRicevutaInput {
  clienteId: number
  dataEmissione: string
  metodo_pagamento: 'contanti' | 'pos' | 'bonifico'
  stato_pagamento: 'pagato' | 'da_incassare'
  dictPie?: string
  righe: CreaRigaInput[]
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

export interface DashboardPeriodo {
  dal: string // YYYY-MM-DD
  al: string  // YYYY-MM-DD
}

export interface WidgetIndicatori {
  soci_attivi: number
  da_rinnovare: number
  certificati_in_scadenza: number
  certificati_scaduti: number
  iscrizioni_in_scadenza: number
  abbonamenti_in_scadenza: number
  incassi_pagati: number
  incassi_da_incassare: number
}

export interface ClienteInScadenza {
  cliente_id: number
  nome: string
  cognome: string
  tipo: 'certificato' | 'iscrizione' | 'abbonamento'
  nome_tipo: string
  data_scadenza: string
  giorni_alla_scadenza: number
}

/** Voce non pagata (iscrizione o abbonamento) mostrata nel dettaglio «Da incassare» della dashboard. */
export interface VoceDaIncassare {
  tipo: 'iscrizione' | 'abbonamento'
  voce_id: number
  cliente_id: number
  nome: string
  cognome: string
  nome_tipo: string
  data_inizio: string
  data_scadenza: string
  prezzo: number
}

export interface AbbonamentoPerTipo {
  tipo_abbonamento_id: number
  nome: string
  colore: string
  totale: number
}

export interface IncassiPeriodo {
  /** Pagamenti registrati nel periodo (voci per data di pagamento + righe libere di ricevute pagate) */
  incassato: number
  /** Parte dell'incassato su voci che non hanno ancora una ricevuta emessa */
  senza_ricevuta_totale: number
  senza_ricevuta_voci: number
  ricevute_emesse: number
  totale_ricevute: number
}

/** Voce pagata ma non coperta da una ricevuta emessa. */
export interface VocePagataSenzaRicevuta extends VoceDaIncassare {
  data_pagamento: string
}

export interface NuoviTesseramenti {
  totale: number
}

export interface CompleannoDellaSett {
  cliente_id: number
  nome: string
  cognome: string
  data_nascita: string
  giorno_mese: string // gg/mm
}

// ── Backup ────────────────────────────────────────────────────────────────────

export interface BackupManifest {
  /** Versione schema DB al momento del backup (PRAGMA user_version). */
  version: number
  /** ISO datetime di creazione backup. */
  createdAt: string
  /** Versione dell'applicazione. */
  appVersion: string
  /** Percorso originale del file DB (per info). */
  dbPath: string
  /** Slot della chiave di recupero valida al momento del backup (assente nei backup precedenti). */
  recupero?: SlotSblocco
}

export interface BackupLocaleInfo {
  /** Percorso completo del file .db di backup. */
  path: string
  /** ISO datetime di creazione (dal manifest; fallback mtime del file). */
  createdAt: string
  /** Versione app al backup (dal manifest; '' se assente). */
  appVersion: string
  /** user_version dello schema al backup (dal manifest; 0 se assente). */
  version: number
}

export interface DriveBackupItem {
  id: string
  nome: string
  createdAt: string
  size: number
}

// ── Sincronizzazione Drive ──────────────────────────────────────────────────────

/** Stato della sincronizzazione multi-dispositivo via Google Drive. */
export interface SyncStatus {
  /** Sincronizzazione abilitata dall'utente. */
  enabled: boolean
  /** Google Drive connesso (token presenti). */
  connected: boolean
  /** ISO datetime dell'ultimo sync riuscito, o null se mai sincronizzato. */
  lastSyncAt: string | null
  /** true se il DB locale ha modifiche non ancora caricate. */
  dirty: boolean
  /** true se c'è un conflitto pendente non ancora risolto. */
  conflict: boolean
  /** Intervallo di polling in secondi (default 60). */
  pollingSec: number
}

// ── ElectronAPI ───────────────────────────────────────────────────────────────

export interface ElectronAPI {
  /** Piattaforma del sistema operativo ('darwin', 'win32', 'linux', …). */
  platform: NodeJS.Platform
  db: {
    getState: () => Promise<{ state: DbState }>
    setup: (password: string) => Promise<void>
    unlock: (password: string) => Promise<void>
    isOpen: () => Promise<boolean>
    changePassword: (oldPassword: string, newPassword: string) => Promise<void>
    /** Sblocca con la chiave di recupero; poi lo stato diventa `recupero`. */
    unlockRecupero: (chiave: string) => Promise<void>
    unlockPin: (pin: string) => Promise<EsitoSbloccoPin>
  }
  recupero: {
    /** Imposta la nuova master password dopo lo sblocco con chiave; restituisce la nuova chiave. */
    completa: (nuovaPassword: string) => Promise<string>
  }
  sicurezza: {
    stato: () => Promise<StatoSblocco>
    /** Crea (o sostituisce) la chiave di recupero; restituisce la chiave formattata. */
    generaChiaveRecupero: (password: string) => Promise<string>
    /** Salva il testo in un .txt scelto dall'utente; false se annullato. */
    salvaChiaveTxt: (contenuto: string) => Promise<boolean>
    impostaPin: (password: string, pin: string) => Promise<void>
    disattivaPin: () => Promise<void>
  }
  settings: {
    get: () => Promise<AppSettings>
    set: (settings: Partial<AppSettings>) => Promise<void>
  }
  app: {
    getVersion: () => Promise<string>
  }
  changelog: {
    /** Novità non ancora viste dall'utente (dalla più recente). */
    getPending: () => Promise<VoceChangelog[]>
    /** Registra la versione corrente come vista. */
    markSeen: () => Promise<void>
    /** Note della versione installata (0 o 1 voce). */
    getCurrent: () => Promise<VoceChangelog[]>
  }
  clienti: {
    list: (filters?: ClientiFilters) => Promise<ClienteRow[]>
    get: (id: number) => Promise<ClienteRow | null>
    tutelati: (tutoreId: number) => Promise<ClienteRow[]>
    create: (data: CreateClienteInput) => Promise<ClienteRow>
    update: (id: number, data: UpdateClienteInput) => Promise<ClienteRow>
    anonimizza: (id: number) => Promise<void>
    import: {
      analizza: (path: string) => Promise<ImportPreview>
      esegui: (path: string) => Promise<ImportReport>
      template: (destPath: string) => Promise<void>
    }
    count: () => Promise<number>
  }
  certificati: {
    list: (clienteId: number) => Promise<CertificatoRow[]>
    add: (data: CreateCertificatoInput) => Promise<CertificatoRow>
    /** Elimina tutti i certificati del cliente. */
    rimuovi: (clienteId: number) => Promise<void>
  }
  catalogo: {
    tipiIscrizione: {
      list: (includeNonValidi?: boolean) => Promise<TipoIscrizioneRow[]>
      create: (data: CreateTipoIscrizioneInput) => Promise<TipoIscrizioneRow>
      update: (id: number, data: UpdateTipoIscrizioneInput) => Promise<TipoIscrizioneRow>
      delete: (id: number) => Promise<void>
      invalida: (id: number) => Promise<void>
    }
    tipiAbbonamento: {
      list: (includeNonValidi?: boolean) => Promise<TipoAbbonamentoRow[]>
      create: (data: CreateTipoAbbonamentoInput) => Promise<TipoAbbonamentoRow>
      update: (id: number, data: UpdateTipoAbbonamentoInput) => Promise<TipoAbbonamentoRow>
      delete: (id: number) => Promise<void>
      invalida: (id: number) => Promise<void>
    }
  }
  iscrizioni: {
    assegna: (data: AssegnaIscrizioneInput) => Promise<IscrizioneClienteRow>
    rinnova: (vecchiaId: number | null, data: AssegnaIscrizioneInput) => Promise<IscrizioneClienteRow>
    getAttiva: (clienteId: number) => Promise<IscrizioneClienteRow | null>
    list: (clienteId: number) => Promise<IscrizioneClienteRow[]>
    updateDate: (id: number, dataInizio: string, dataScadenza: string) => Promise<IscrizioneClienteRow>
    invalida: (id: number) => Promise<IscrizioneClienteRow>
    setPagamento: (args: { id: number; stato: 'pagato' | 'da_incassare' }) => Promise<void>
  }
  abbonamenti: {
    assegna: (data: AssegnaAbbonamentoInput) => Promise<AbbonamentoClienteRow>
    list: (clienteId: number, soloAttivi?: boolean) => Promise<AbbonamentoClienteRow[]>
    updateDate: (id: number, dataInizio: string, dataScadenza: string) => Promise<AbbonamentoClienteRow>
    invalida: (id: number) => Promise<AbbonamentoClienteRow>
    setPagamento: (args: { id: number; stato: 'pagato' | 'da_incassare' }) => Promise<void>
  }
  ricevute: {
    crea: (data: CreaRicevutaInput) => Promise<RicevutaConRighe>
    get: (id: number) => Promise<RicevutaConRighe | null>
    list: (filters?: RicevutaFilters) => Promise<RicevutaRow[]>
    annulla: (id: number) => Promise<RicevutaRow>
    vociPagabili: (clienteId: number) => Promise<VocePagabile[]>
    anni: () => Promise<number[]>
    numerazione: () => Promise<NumerazioneAnno[]>
    salvaNumerazione: (voci: VoceNumerazione[]) => Promise<NumerazioneAnno[]>
  }
  pdf: {
    genera: (args: { ricevutaId: number }) => Promise<string>
  }
  dashboard: {
    indicatori: (params: {
      oggi: string
      giorniCert: number
      giorniIsc: number
      giorniAbb: number
      dal: string
      al: string
    }) => Promise<WidgetIndicatori>
    scadenze: (params: {
      oggi: string
      giorniCert: number
      giorniIsc: number
      giorniAbb: number
    }) => Promise<ClienteInScadenza[]>
    abbonamenti: (params: { soloAttivi?: boolean }) => Promise<AbbonamentoPerTipo[]>
    incassi: (params: { periodo: DashboardPeriodo }) => Promise<IncassiPeriodo>
    tesseramenti: (params: { periodo: DashboardPeriodo }) => Promise<NuoviTesseramenti>
    compleanni: (params: { dalGiorno: string; alGiorno: string }) => Promise<CompleannoDellaSett[]>
    vociDaIncassare: () => Promise<VoceDaIncassare[]>
    pagatiSenzaRicevuta: (params: { periodo: DashboardPeriodo }) => Promise<VocePagataSenzaRicevuta[]>
  }
  backup: {
    locale: (args: { destinazionePath: string }) => Promise<BackupManifest>
    automatico: () => Promise<string>
    listLocale: () => Promise<BackupLocaleInfo[]>
    verifica: (args: { backupPath: string }) => Promise<BackupManifest>
    ripristina: (args: { backupPath: string } & CredenzialiRipristino) => Promise<void>
    reset: (args: { nuovaPassword: string }) => Promise<void>
    drive: {
      connect: () => Promise<void>
      disconnect: () => Promise<void>
      isConnected: () => Promise<boolean>
      backup: (args: { backupPath: string }) => Promise<string>
      list: () => Promise<DriveBackupItem[]>
      restore: (args: { fileId: string } & CredenzialiRipristino) => Promise<void>
    }
  }
  cf: {
    cercaComuni: (query: string) => Promise<ComuneInfo[]>
    calcola: (input: { nome: string; cognome: string; dataNascita: string; sesso: 'M' | 'F'; codiceComune: string }) => Promise<string>
  }
  dialog: {
    showOpenDialog: (options?: {
      title?: string
      filters?: { name: string; extensions: string[] }[]
      properties?: Array<'openFile' | 'openDirectory'>
    }) => Promise<{ canceled: boolean; filePaths: string[] }>
    showSaveDialog: (options?: {
      title?: string
      defaultPath?: string
      filters?: { name: string; extensions: string[] }[]
    }) => Promise<{ canceled: boolean; filePath: string }>
  }
  updater: {
    check: () => Promise<void>
    install: () => Promise<void>
    /** macOS: rivela in Finder il pacchetto di aggiornamento scaricato. */
    revealDownload: () => Promise<void>
  }
  sync: {
    status: () => Promise<SyncStatus>
    now: () => Promise<void>
    check: () => Promise<void>
    resolve: (scelta: 'remoto' | 'locale' | 'copia') => Promise<void>
    enable: () => Promise<void>
    disable: () => Promise<void>
    setPolling: (sec: number) => Promise<void>
  }
  on: (channel: string, callback: (...args: unknown[]) => void) => () => void
  off: (channel: string, callback: (...args: unknown[]) => void) => void
}

// ── Auto-update ───────────────────────────────────────────────────────────────

export interface UpdateInfo {
  version: string
  releaseNotes?: string
}

export interface UpdateProgress {
  percent: number
  bytesPerSecond: number
  total: number
  transferred: number
}

// ── Numerazione ricevute ──────────────────────────────────────────────────────

/** Numerazione di un anno, come mostrata all'utente. */
export interface NumerazioneAnno {
  anno: number
  /** Ultimo numero raggiunto: il maggiore tra quello impostato e l'ultima emessa. */
  ultimo_numero: number
  /** Ultima ricevuta emessa nell'anno, annullate comprese; 0 = nessuna. */
  ultimo_emesso: number
}

/** Valore da salvare per un anno: la ricevuta successiva prende `ultimo_numero + 1`. */
export interface VoceNumerazione {
  anno: number
  ultimo_numero: number
}
