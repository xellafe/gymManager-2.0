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
 * I limiti valgono per ciò che si imposta, non per ciò che è già registrato: un anno
 * con ricevute e il numero dell'ultima emessa si accettano sempre (altrimenti un
 * refuso nella data di una ricevuta bloccherebbe ogni salvataggio).
 */
export function validaNumerazione(
  voci: VoceNumerazione[],
  ultimiEmessi: Map<number, number>
): void {
  // L'input arriva dal renderer: qualcosa che non è un elenco non deve valere "elenco vuoto"
  if (!Array.isArray(voci)) throw new Error('NUMERAZIONE_ANNO_NON_VALIDO')

  const anni = new Set<number>()
  for (const voce of voci) {
    if (typeof voce !== 'object' || voce === null) throw new Error('NUMERAZIONE_ANNO_NON_VALIDO')
    const { anno, ultimo_numero } = voce
    const nelLimite = anno >= ANNO_MIN && anno <= ANNO_MAX
    if (!Number.isInteger(anno) || (!nelLimite && !ultimiEmessi.has(anno))) {
      throw new Error('NUMERAZIONE_ANNO_NON_VALIDO')
    }
    if (anni.has(anno)) throw new Error('NUMERAZIONE_ANNO_DOPPIO')
    anni.add(anno)

    const emesso = ultimiEmessi.get(anno) ?? 0
    const troppoAlto = ultimo_numero > NUMERO_MAX && ultimo_numero !== emesso
    if (!Number.isInteger(ultimo_numero) || ultimo_numero < 0 || troppoAlto) {
      throw new Error('NUMERAZIONE_NUMERO_NON_VALIDO')
    }
    if (ultimo_numero < emesso) {
      throw new Error(`NUMERAZIONE_SOTTO_ULTIMA_EMESSA:${anno}:${emesso}`)
    }
  }
}
