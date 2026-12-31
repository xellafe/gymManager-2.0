/**
 * Calcoli della finestra «Numerazione delle ricevute». Funzioni pure: le regole vere
 * le applica il processo main al salvataggio (src/main/domain/numerazione.ts).
 */
import type { VoceNumerazione } from '../../../../types/shared'

const ANNO_MIN = 2000
const ANNO_MAX = 2100
const NUMERO_MAX = 999999

/** Numero della ricevuta che segue `ultimo`, nel formato stampato: `2026-119`. */
export function prossimaRicevuta(anno: number, ultimo: number): string {
  return `${anno}-${ultimo + 1}`
}

/** Il primo anno dopo quello corrente che non è già in elenco. */
export function primoAnnoLibero(anni: number[], corrente: number): number {
  let anno = corrente + 1
  while (anni.includes(anno)) anno++
  return anno
}

function intero(testo: string): number {
  const pulito = testo.trim()
  return /^\d+$/.test(pulito) ? Number(pulito) : NaN
}

/** «Ultimo numero» di una riga: intero da 0 in su, mai sotto l'ultima ricevuta emessa. */
export function validaUltimo(
  testo: string,
  ultimoEmesso: number
): { valore: number } | { errore: 'non_valido' | 'sotto_ultima' } {
  const valore = intero(testo)
  // Oltre il massimo si accetta solo il numero già emesso, come nel processo main
  if (Number.isNaN(valore) || (valore > NUMERO_MAX && valore !== ultimoEmesso)) {
    return { errore: 'non_valido' }
  }
  return valore < ultimoEmesso ? { errore: 'sotto_ultima' } : { valore }
}

/** «Aggiungi un anno»: si indica il numero della PRIMA ricevuta, si salva l'ultimo raggiunto. */
export function validaNuovoAnno(
  testoAnno: string,
  testoIniziale: string,
  anni: number[]
): { voce: VoceNumerazione } | { errore: 'anno' | 'doppio' | 'numero' } {
  const anno = intero(testoAnno)
  if (!(anno >= ANNO_MIN && anno <= ANNO_MAX)) return { errore: 'anno' }
  if (anni.includes(anno)) return { errore: 'doppio' }
  const iniziale = intero(testoIniziale)
  if (!(iniziale >= 1 && iniziale - 1 <= NUMERO_MAX)) return { errore: 'numero' }
  return { voce: { anno, ultimo_numero: iniziale - 1 } }
}
