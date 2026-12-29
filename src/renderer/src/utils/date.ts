/**
 * Date di calendario `YYYY-MM-DD` calcolate sull'ora locale.
 * Non usare toISOString(): è in UTC, e in Italia tra mezzanotte e l'1-2 di notte darebbe il
 * giorno prima (una ricevuta del 1° gennaio finirebbe nella serie dell'anno precedente).
 */

/** Data locale di `d` in formato `YYYY-MM-DD`. */
export function isoLocale(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Oggi, in formato `YYYY-MM-DD` locale. */
export function oggiIso(): string {
  return isoLocale(new Date())
}

/**
 * Aggiunge N mesi a una data `YYYY-MM-DD` (stessa regola di Date#setMonth: 31/01 + 1 mese → 03/03).
 * Stringa vuota se la data manca.
 */
export function aggiungiMesiIso(ymd: string, mesi: number): string {
  if (!ymd) return ''
  const [y, m, d] = ymd.split('-').map(Number)
  return isoLocale(new Date(y, m - 1 + mesi, d))
}
