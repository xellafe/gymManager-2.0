/**
 * Codice d'errore stabile lanciato dal processo main (es. 'TUTORE_RICHIESTO').
 * Electron lo inoltra come "Error invoking remote method '…': Error: CODICE": si prende
 * l'ultima parola in maiuscolo. null se il messaggio non termina con un codice.
 */
export function codiceErrore(err: unknown): string | null {
  const messaggio = err instanceof Error ? err.message : String(err)
  const trovato = /\b([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)\s*$/.exec(messaggio)
  return trovato ? trovato[1] : null
}

/**
 * Importo scritto all'italiana ("25,50", "1.234,56") o col punto decimale ("25.50").
 * NaN se non è un numero.
 */
export function parseImporto(testo: string): number {
  const pulito = testo.trim().replace(/\s|€/g, '')
  if (pulito === '') return NaN
  const normalizzato = pulito.includes(',') ? pulito.replace(/\./g, '').replace(',', '.') : pulito
  return /^\d+(\.\d+)?$/.test(normalizzato) ? Number(normalizzato) : NaN
}
