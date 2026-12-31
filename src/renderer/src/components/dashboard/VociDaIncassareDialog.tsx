import React, { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { VoceDaIncassare, VocePagataSenzaRicevuta } from '../../../../types/shared'
import type { DashboardPeriodo } from './types'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import Spinner from '../ui/Spinner'
import {
  alertErrorClass,
  linkClass,
  piedeFinestraClass,
  tdCentroClass,
  tdClass,
  thCentroClass,
  theadClass,
  thClass,
} from '../ui/form-classes'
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

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t(`${chiavi}.titolo`)}
      maxWidth="max-w-[45rem]"
      senzaPulsanteChiudi
    >
      {errore ? (
        <div className={`${alertErrorClass} mb-4 flex items-center justify-between gap-4`} role="alert">
          <span>{t('common.error_generic')}</span>
          <Button variant="secondary" size="sm" onClick={() => void carica()}>
            {t('common.riprova')}
          </Button>
        </div>
      ) : voci === null ? (
        <Spinner className="py-6 justify-center" />
      ) : voci.length === 0 ? (
        <p className="pb-6 text-sm text-gray-600 dark:text-gray-300">{t(`${chiavi}.vuoto`)}</p>
      ) : (
        <>
          <p className="-mt-2 mb-4 text-sm text-gray-700 dark:text-gray-300">
            {t(`${chiavi}.riepilogo`, { count: voci.length, totale: formatValuta(totale) })}
            {variante === 'senza_ricevuta' && ` ${t('dashboard.senza_ricevuta.istruzioni')}`}
          </p>
          <div className="-mx-6 max-h-[60vh] overflow-y-auto">
            <table className="w-full border-separate border-spacing-0" aria-label={t(`${chiavi}.tabella`)}>
              <thead className={`${theadClass} sticky top-0`}>
                <tr>
                  <th scope="col" className={thClass}>{t('dashboard.da_incassare.colonne.cliente')}</th>
                  <th scope="col" className={thClass}>{t('dashboard.da_incassare.colonne.voce')}</th>
                  <th scope="col" className={thCentroClass}>{t('dashboard.da_incassare.colonne.importo')}</th>
                  <th scope="col" className={thClass}>
                    <span className="sr-only">{t('common.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {voci.map((v) => (
                  <tr key={`${v.tipo}-${v.voce_id}`}>
                    <td className={`${tdClass} font-semibold`}>{formatNomeCliente(v)}</td>
                    <td className={tdClass}>
                      {v.nome_tipo}
                      <span className="block text-gray-600 dark:text-gray-400 tabular-nums">
                        {t(`dashboard.scadenze.tipo.${v.tipo}`)} ·{' '}
                        {/* Le date non si spezzano: a capo si va solo dopo il punto */}
                        <span className="whitespace-nowrap">
                          {v.data_pagamento
                            ? t('dashboard.senza_ricevuta.pagata_il', { data: formatData(v.data_pagamento) })
                            : t('dashboard.da_incassare.periodo', { dal: formatData(v.data_inizio), al: formatData(v.data_scadenza) })}
                        </span>
                      </span>
                    </td>
                    <td className={`${tdCentroClass} tabular-nums whitespace-nowrap`}>{formatValuta(v.prezzo)}</td>
                    <td className={`${tdClass} whitespace-nowrap`}>
                      <button
                        type="button"
                        onClick={() => onApriCliente(v.cliente_id)}
                        aria-label={t('dashboard.da_incassare.apri_scheda_aria', { nome: formatNomeCliente(v) })}
                        className={`${linkClass} min-h-10`}
                      >
                        {t('dashboard.da_incassare.apri_scheda')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <div className={piedeFinestraClass}>
        <Button onClick={onClose}>{t('common.close')}</Button>
      </div>
    </Modal>
  )
}
