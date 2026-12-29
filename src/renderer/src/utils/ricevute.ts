import type { RicevutaRow } from '../../../types/shared'
import { formatValuta } from './formato'

/** Numero di ricevuta come appare sul documento, es. "2026-12". */
export function numeroRicevuta(r: Pick<RicevutaRow, 'anno' | 'numero'>): string {
  return `${r.anno}-${r.numero}`
}

/** Parametri del messaggio di conferma dell'annullamento: quale ricevuta, a chi, quanto. */
export function parametriAnnullamento(
  r: Pick<RicevutaRow, 'anno' | 'numero' | 'intestatario_cognome' | 'intestatario_nome' | 'totale'>,
): { numero: string; cliente: string; importo: string } {
  return {
    numero: numeroRicevuta(r),
    cliente: `${r.intestatario_cognome} ${r.intestatario_nome}`.trim(),
    importo: formatValuta(r.totale),
  }
}
