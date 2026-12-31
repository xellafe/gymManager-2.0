import React, { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { VoceDaIncassare, VocePagataSenzaRicevuta } from '../../../../types/shared'
import type { DashboardPeriodo } from './types'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import Spinner from '../ui/Spinner'
import { alertErrorClass, theadClass, thClass } from '../ui/form-classes'
import { formatNomeCliente } from '../../utils/dominio'
import { formatData, formatValuta } from '../../utils/formato'

/**
 * Quali voci elencare:
 * - da_incassare:   voci non pagate (dettaglio del totale «Da incassare»)
 * - senza_ricevuta: voci pagate nel periodo senza ricevuta emessa (dettaglio dell'«Incassato»)
 */
export type VarianteVoci = 'da_incassare' | 'senza_ricevuta'

interface VociDaIncassareDialogProps {
  isOpen: boolean
  variante: VarianteVoci
  /** Obbligatorio per 'senza_ricevuta' */
  periodo?: DashboardPeriodo
  onClose: () => void
  onApriCliente: (clienteId: number) => void
}

type Voce = VoceDaIncassare & { data_pagamento?: string }

/** Elenco di voci dalla dashboard: ogni riga apre il suo cliente, dove si paga o si emette la ricevuta. */
export default function VociDaIncassareDialog({
  isOpen,
  variante,
  periodo,
  onClose,
  onApriCliente,
}: VociDaIncassareDialogProps): React.JSX.Element | null {
  const { t } = useTranslation()
  const [voci, setVoci] = useState<Voce[] | null>(null)
  const [errore, setErrore] = useState(false)
  const chiavi = `dashboard.${variante}`
  const dal = periodo?.dal
  const al = periodo?.al

  const carica = useCallback(async (): Promise<void> => {
    setErrore(false)
    setVoci(null)
    try {
      if (variante === 'senza_ricevuta') {
        if (!dal || !al) return
        const risultato: VocePagataSenzaRicevuta[] = await window.api.dashboard.pagatiSenzaRicevuta({
          periodo: { dal, al },
        })
        setVoci(risultato)
      } else {
        setVoci(await window.api.dashboard.vociDaIncassare())
      }
    } catch {
      setErrore(true)
    }
  }, [variante, dal, al])

  useEffect(() => {
    if (isOpen) void carica()
  }, [isOpen, carica])

  const totale = voci?.reduce((acc, v) => acc + v.prezzo, 0) ?? 0
  const conDataPagamento = variante === 'senza_ricevuta'

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t(`${chiavi}.titolo`)} maxWidth="max-w-3xl">
      {errore ? (
        <div className={`${alertErrorClass} flex items-center justify-between gap-4`} role="alert">
          <span>{t('common.error_generic')}</span>
          <Button variant="secondary" size="sm" onClick={() => void carica()}>
            {t('common.riprova')}
          </Button>
        </div>
      ) : voci === null ? (
        <Spinner className="py-6 justify-center" />
      ) : voci.length === 0 ? (
        <p className="py-4 text-sm text-gray-600 dark:text-gray-300">{t(`${chiavi}.vuoto`)}</p>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-gray-700 dark:text-gray-200">
            {t(`${chiavi}.riepilogo`, { count: voci.length, totale: formatValuta(totale) })}{' '}
            {t(`${chiavi}.istruzioni`)}
          </p>
          <div className="max-h-[60vh] overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700">
            <table className="w-full text-sm" aria-label={t(`${chiavi}.tabella`)}>
              <thead className={`${theadClass} sticky top-0`}>
                <tr>
                  <th scope="col" className={thClass}>{t('dashboard.da_incassare.colonne.cliente')}</th>
                  <th scope="col" className={thClass}>{t('dashboard.da_incassare.colonne.voce')}</th>
                  <th scope="col" className={thClass}>
                    {conDataPagamento ? t('dashboard.senza_ricevuta.pagata_il') : t('dashboard.da_incassare.colonne.periodo')}
                  </th>
                  <th scope="col" className={`${thClass} text-right`}>{t('dashboard.da_incassare.colonne.importo')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {voci.map((v) => (
                  <tr key={`${v.tipo}-${v.voce_id}`}>
                    <td className="px-4 py-2">
                      <button
                        type="button"
                        onClick={() => onApriCliente(v.cliente_id)}
                        className="text-left font-medium text-primary-700 dark:text-primary-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded"
                      >
                        {formatNomeCliente(v)}
                      </button>
                    </td>
                    <td className="px-4 py-2 text-gray-700 dark:text-gray-200">
                      {t(`dashboard.scadenze.tipo.${v.tipo}`)} · {v.nome_tipo}
                    </td>
                    <td className="px-4 py-2 text-gray-700 dark:text-gray-200 tabular-nums whitespace-nowrap">
                      {conDataPagamento && v.data_pagamento
                        ? formatData(v.data_pagamento)
                        : t('dashboard.da_incassare.periodo', { dal: formatData(v.data_inizio), al: formatData(v.data_scadenza) })}
                    </td>
                    <td className="px-4 py-2 text-right text-gray-900 dark:text-gray-100 tabular-nums whitespace-nowrap">
                      {formatValuta(v.prezzo)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  )
}
