/**
 * Regole della numerazione ricevute impostata dall'utente (invariante 6).
 * Funzioni pure: il chiamante legge dal DB le ultime ricevute emesse.
 */
import type { VoceNumerazione } from '../../types/shared'

const ANNO_MIN = 2000
const ANNO_MAX = 2100
const NUMERO_MAX = 999999

/**
 * Valida l'intero elenco da salvare.
 * `ultimiEmessi`: anno → numero dell'ultima ricevuta emessa (annullate comprese).
 */
export function validaNumerazione(
  voci: VoceNumerazione[],
  ultimiEmessi: Map<number, number>
): void {
  // L'input arriva dal renderer: qualcosa che non è un elenco non deve valere "elenco vuoto"
  if (!Array.isArray(voci)) throw new Error('NUMERAZIONE_ANNO_NON_VALIDO')

  const anni = new Set<number>()
  for (const { anno, ultimo_numero } of voci) {
    if (!Number.isInteger(anno) || anno < ANNO_MIN || anno > ANNO_MAX) {
      throw new Error('NUMERAZIONE_ANNO_NON_VALIDO')
    }
    if (anni.has(anno)) throw new Error('NUMERAZIONE_ANNO_DOPPIO')
    anni.add(anno)

    if (!Number.isInteger(ultimo_numero) || ultimo_numero < 0 || ultimo_numero > NUMERO_MAX) {
      throw new Error('NUMERAZIONE_NUMERO_NON_VALIDO')
    }
    const emesso = ultimiEmessi.get(anno) ?? 0
    if (ultimo_numero < emesso) {
      throw new Error(`NUMERAZIONE_SOTTO_ULTIMA_EMESSA:${anno}:${emesso}`)
    }
  }
}
