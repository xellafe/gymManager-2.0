import { readFileSync, writeFileSync } from 'fs'

/**
 * Dimensione e posizione della finestra principale, ricordate tra un avvio e l'altro.
 * Vive in un file JSON in userData e non nel DB: la finestra si apre prima dello sblocco.
 * Le funzioni di calcolo sono pure (niente Electron) per poterle testare.
 */

export interface Rettangolo {
  x: number
  y: number
  width: number
  height: number
}

export interface StatoFinestra extends Rettangolo {
  maximized: boolean
}

export interface BoundsIniziali {
  /** Assenti: Electron centra la finestra sullo schermo principale. */
  x?: number
  y?: number
  width: number
  height: number
  maximized: boolean
}

export const DIMENSIONE_PREDEFINITA = { width: 1440, height: 900 }
export const DIMENSIONE_MINIMA = { width: 1024, height: 600 }

/** Porzione della barra del titolo che deve restare su uno schermo per poter spostare la finestra. */
const VISIBILE_MIN = { width: 120, height: 40 }

function numeroFinito(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

/** Valida il contenuto letto dal file; null se mancante o malformato. */
export function parseStatoFinestra(raw: unknown): StatoFinestra | null {
  if (typeof raw !== 'object' || raw === null) return null
  const o = raw as Record<string, unknown>
  if (!numeroFinito(o.x) || !numeroFinito(o.y) || !numeroFinito(o.width) || !numeroFinito(o.height)) {
    return null
  }
  if (o.width <= 0 || o.height <= 0) return null
  return {
    x: Math.round(o.x),
    y: Math.round(o.y),
    width: Math.round(o.width),
    height: Math.round(o.height),
    maximized: o.maximized === true,
  }
}

/** true se l'angolo in alto a sinistra (la barra del titolo) cade dentro l'area. */
function titoloVisibileIn(stato: Rettangolo, area: Rettangolo): boolean {
  const sinistra = Math.max(stato.x, area.x)
  const destra = Math.min(stato.x + stato.width, area.x + area.width)
  const sopra = Math.max(stato.y, area.y)
  const sotto = Math.min(stato.y + VISIBILE_MIN.height, area.y + area.height)
  return destra - sinistra >= VISIBILE_MIN.width && sotto - sopra >= VISIBILE_MIN.height
}

function limita(valore: number, minimo: number, massimo: number): number {
  return Math.max(minimo, Math.min(valore, massimo))
}

/**
 * Calcola dimensione e posizione di apertura.
 * - Stato salvato su uno schermo ancora presente: lo riusa, adattando la dimensione allo schermo.
 * - Altrimenti (primo avvio, schermo scollegato, file corrotto): dimensione predefinita,
 *   ridotta se lo schermo principale è più piccolo, e finestra centrata.
 */
export function calcolaBoundsIniziali(
  salvato: StatoFinestra | null,
  areeSchermi: Rettangolo[],
  areaPrincipale: Rettangolo,
): BoundsIniziali {
  const area = salvato ? areeSchermi.find((a) => titoloVisibileIn(salvato, a)) : undefined

  if (salvato && area) {
    const width = limita(salvato.width, DIMENSIONE_MINIMA.width, Math.max(area.width, DIMENSIONE_MINIMA.width))
    const height = limita(salvato.height, DIMENSIONE_MINIMA.height, Math.max(area.height, DIMENSIONE_MINIMA.height))
    return { x: salvato.x, y: salvato.y, width, height, maximized: salvato.maximized }
  }

  return {
    width: limita(DIMENSIONE_PREDEFINITA.width, DIMENSIONE_MINIMA.width, Math.max(areaPrincipale.width, DIMENSIONE_MINIMA.width)),
    height: limita(DIMENSIONE_PREDEFINITA.height, DIMENSIONE_MINIMA.height, Math.max(areaPrincipale.height, DIMENSIONE_MINIMA.height)),
    maximized: salvato?.maximized ?? false,
  }
}

/** Legge lo stato salvato; null se il file non esiste o non è valido. */
export function caricaStatoFinestra(percorso: string): StatoFinestra | null {
  try {
    return parseStatoFinestra(JSON.parse(readFileSync(percorso, 'utf-8')))
  } catch {
    return null
  }
}

/** Salva lo stato; gli errori di scrittura non devono impedire la chiusura. */
export function salvaStatoFinestra(percorso: string, stato: StatoFinestra): boolean {
  try {
    writeFileSync(percorso, JSON.stringify(stato), 'utf-8')
    return true
  } catch {
    return false
  }
}
