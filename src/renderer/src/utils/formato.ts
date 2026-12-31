/**
 * Formattazione italiana condivisa nel renderer (invariante 8):
 * importi `1.234,56 €`, date `gg/mm/aaaa`.
 */

// useGrouping 'always': per l'italiano Intl non separa le migliaia sotto le 5 cifre
// ("1234,56 €"); l'invariante 8 richiede sempre il punto ("1.234,56 €"), come il PDF.
const FORMATO_EURO = new Intl.NumberFormat('it-IT', {
  style: 'currency',
  currency: 'EUR',
  useGrouping: 'always',
})

/** Formatta un importo in euro, es. `1.234,56 €`. */
export function formatValuta(importo: number): string {
  return FORMATO_EURO.format(importo)
}

/** Converte una data `YYYY-MM-DD`, con o senza orario (ISO o SQLite), in `gg/mm/aaaa`; `—` se assente. */
export function formatData(ymd: string | null | undefined): string {
  if (!ymd) return '—'
  const [y, m, d] = ymd.split(/[T ]/)[0].split('-')
  return `${d}/${m}/${y}`
}
