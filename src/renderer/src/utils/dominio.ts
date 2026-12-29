/**
 * Funzioni di utilità di dominio condivise nel renderer.
 * Non importano da main/domain per rispettare il confine di processo.
 */
import type { ClienteRow } from '../../../types/shared'

/**
 * Determina se la data di nascita corrisponde a un minorenne
 * (cioè non ha ancora compiuto 18 anni alla data odierna).
 */
export function isMinorenne(dataNascita: string | null | undefined): boolean {
  if (!dataNascita) return false
  const nascita = new Date(dataNascita)
  if (isNaN(nascita.getTime())) return false
  const oggi = new Date()
  const anni18fa = new Date(oggi.getFullYear() - 18, oggi.getMonth(), oggi.getDate())
  return nascita > anni18fa
}

/** Età in anni compiuti alla data `oggi`; null se la data di nascita manca o non è valida. */
export function calcolaEta(
  dataNascita: string | null | undefined,
  oggi: Date = new Date(),
): number | null {
  if (!dataNascita) return null
  const [y, m, d] = dataNascita.split('T')[0].split('-').map(Number)
  if (!y || !m || !d) return null
  let eta = oggi.getFullYear() - y
  const mese = oggi.getMonth() + 1
  if (mese < m || (mese === m && oggi.getDate() < d)) eta--
  return eta >= 0 ? eta : null
}

/** Indirizzo su una riga, es. "Via Roma 1, 00100 Roma (RM)"; null se non c'è nessun dato. */
export function formatIndirizzo(c: {
  via: string | null
  civico: string | null
  cap: string | null
  citta: string | null
  provincia: string | null
}): string | null {
  const strada = [c.via, c.civico].filter(Boolean).join(' ')
  const localita = [c.cap, c.citta].filter(Boolean).join(' ')
  const provincia = c.provincia ? `(${c.provincia})` : ''
  const seconda = [localita, provincia].filter(Boolean).join(' ')
  const indirizzo = [strada, seconda].filter(Boolean).join(', ')
  return indirizzo || null
}

/**
 * Somma degli importi ancora da incassare su iscrizioni e abbonamenti del cliente.
 * Le voci invalidate non contano (non sono più dovute).
 */
export function totaleDaIncassare(
  voci: { prezzo: number; stato: string; stato_pagamento: 'pagato' | 'da_incassare' }[],
): number {
  return voci
    .filter((v) => v.stato_pagamento === 'da_incassare' && v.stato !== 'invalidata' && v.stato !== 'invalidato')
    .reduce((somma, v) => somma + v.prezzo, 0)
}

/**
 * Formato del CF a 16 caratteri. Nelle posizioni numeriche sono ammesse anche le lettere di
 * omocodia (L M N P Q R S T U V al posto di 0–9). Il controllo completo è nel processo main.
 */
const CF_FORMATO = /^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/

/** CF numerico provvisorio: 11 cifre, senza dati anagrafici. */
const CF_PROVVISORIO = /^[0-9]{11}$/

const CIFRA_DA_OMOCODIA: Record<string, string> = {
  L: '0', M: '1', N: '2', P: '3', Q: '4', R: '5', S: '6', T: '7', U: '8', V: '9',
}

/** Verifica la struttura del codice fiscale: 16 caratteri (anche omocodico) o 11 cifre provvisorio. */
export function isFormatoCFValido(cf: string): boolean {
  const upper = cf.toUpperCase().trim()
  return CF_FORMATO.test(upper) || CF_PROVVISORIO.test(upper)
}

/** Mappa dei codici mese del CF (A=gennaio … T=dicembre). */
const CF_MESI: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, H: 6,
  L: 7, M: 8, P: 9, R: 10, S: 11, T: 12,
}

/**
 * Decodifica le informazioni base da un codice fiscale italiano (16 caratteri, anche omocodico).
 * Non richiede il dizionario Belfiore: restituisce data di nascita e sesso.
 *
 * Anno: il CF ha solo due cifre, quindi si sceglie il secolo più recente che non cada nel
 * futuro rispetto a `oggi` (es. nel 2026: "25" → 2025, "28" → 1928).
 * Restituisce null se il CF non ha la struttura attesa.
 */
export function decodeCFBasic(
  cf: string,
  oggi: Date = new Date(),
): { sesso: 'M' | 'F'; annoNascita: number; meseNascita: number; giornoNascita: number } | null {
  const upper = cf.toUpperCase().trim()
  // Solo il CF a 16 caratteri contiene data e sesso (il provvisorio a 11 cifre no)
  if (!CF_FORMATO.test(upper)) return null

  const cifre = (parte: string): string => parte.replace(/[LMNPQRSTUV]/g, (c) => CIFRA_DA_OMOCODIA[c])
  const annoStr = cifre(upper.slice(6, 8))
  const meseChar = upper.slice(8, 9)
  const giornoStr = cifre(upper.slice(9, 11))

  const annoRaw = parseInt(annoStr, 10)
  const secoloCorrente = Math.floor(oggi.getFullYear() / 100) * 100
  const annoNascita =
    secoloCorrente + annoRaw > oggi.getFullYear() ? secoloCorrente - 100 + annoRaw : secoloCorrente + annoRaw

  const meseNascita = CF_MESI[meseChar]
  if (!meseNascita) return null

  let giornoNascita = parseInt(giornoStr, 10)
  let sesso: 'M' | 'F'

  if (giornoNascita > 40) {
    // Femmina: giorno = valore - 40
    giornoNascita -= 40
    sesso = 'F'
  } else {
    sesso = 'M'
  }

  if (giornoNascita < 1 || giornoNascita > 31) return null

  return { sesso, annoNascita, meseNascita, giornoNascita }
}

// ── Helper intestatario ricevuta ──────────────────────────────────────────────

export interface IntestatarioCalcolato {
  nome: string
  cognome: string
  cf: string
  /** CF del minore assistito; valorizzato solo quando l'intestatario è il tutore. */
  assistitoCf: string | null
  /** true se il cliente è minorenne e ha un tutore (intestatario = tutore). */
  isTutore: boolean
}

/** Replica lato renderer della logica intestatario di creaRicevuta (receipts-repository.ts). */
export function calcolaIntestatario(cliente: ClienteRow): IntestatarioCalcolato {
  const haTutore = cliente.tutore_id != null && isMinorenne(cliente.data_nascita)
  if (haTutore) {
    return {
      nome: cliente.tutore_nome ?? '',
      cognome: cliente.tutore_cognome ?? '',
      cf: cliente.tutore_cf ?? '',
      assistitoCf: cliente.codice_fiscale,
      isTutore: true
    }
  }
  return {
    nome: cliente.nome,
    cognome: cliente.cognome,
    cf: cliente.codice_fiscale,
    assistitoCf: null,
    isTutore: false
  }
}

/** Nome cliente formattato in modo coerente: "Cognome Nome". */
export function formatNomeCliente(c: { nome: string; cognome: string }): string {
  return `${c.cognome} ${c.nome}`.trim()
}

/** true se il cliente è minorenne ma non ha un tutore collegato (emissione bloccata, B7). */
export function minoreSenzaTutore(cliente: ClienteRow): boolean {
  return isMinorenne(cliente.data_nascita) && cliente.tutore_id == null
}

/**
 * true se l'indirizzo che finirà sulla ricevuta (via + città + cap) è completo.
 * Controlla gli stessi campi che creaRicevuta scrive come intestatario:
 * tutore_* quando il cliente è minore con tutore, altrimenti i campi del cliente.
 */
export function indirizzoIntestatarioCompleto(cliente: ClienteRow): boolean {
  const haTutore = cliente.tutore_id != null && isMinorenne(cliente.data_nascita)
  const via = haTutore ? cliente.tutore_via : cliente.via
  const citta = haTutore ? cliente.tutore_citta : cliente.citta
  const cap = haTutore ? cliente.tutore_cap : cliente.cap
  return Boolean(via?.trim() && citta?.trim() && cap?.trim())
}
