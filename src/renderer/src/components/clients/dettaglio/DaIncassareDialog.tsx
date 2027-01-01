import React, { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatData, formatValuta } from '../../../utils/formato'
import Badge from '../../ui/Badge'
import Button from '../../ui/Button'
import Modal from '../../ui/Modal'
import Snackbar from '../../ui/Snackbar'
import {
  alertErrorClass,
  linkClass,
  piedeFinestraClass,
  tdCentroClass,
  tdClass,
  tdDestraClass,
  thCentroClass,
  theadClass,
  thClass,
} from '../../ui/form-classes'

/** Iscrizione o abbonamento non ancora pagato, anche scaduto. */
export interface VoceSospesa {
  tipo: 'iscrizione' | 'abbonamento'
  id: number
  nome: string
  data_inizio: string
  data_scadenza: string
  prezzo: number
  inCorso: boolean
  /** Stato già tradotto («Attivo», «Scaduta»). */
  stato: string
}

interface DaIncassareDialogProps {
  isOpen: boolean
  voci: VoceSospesa[]
  totale: number
  onClose: () => void
  /** Salva il pagamento e rilegge le voci; fallisce se non riesce a salvare. */
  onPagamento: (voce: VoceSospesa, stato: 'pagato' | 'da_incassare') => Promise<void>
}

/** «Vedi quali» del riepilogo: le voci da incassare del cliente, da segnare pagate una alla volta. */
export default function DaIncassareDialog({
  isOpen,
  voci,
  totale,
  onClose,
  onPagamento,
}: DaIncassareDialogProps): React.JSX.Element {
  const { t } = useTranslation()
  const [errore, setErrore] = useState(false)
  /** Ultima voce segnata pagata: si può annullare. */
  const [pagata, setPagata] = useState<VoceSospesa | null>(null)
  const chiudiNotifica = useCallback((): void => setPagata(null), [])

  useEffect(() => {
    if (isOpen) return
    setErrore(false)
    setPagata(null)
  }, [isOpen])

  async function segna(voce: VoceSospesa, stato: 'pagato' | 'da_incassare'): Promise<void> {
    setErrore(false)
    setPagata(null)
    try {
      await onPagamento(voce, stato)
      if (stato === 'pagato') setPagata(voce)
    } catch {
      setErrore(true)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('clienti.dettaglio.riepilogo_da_incassare')}
      maxWidth="max-w-[45rem]"
      senzaPulsanteChiudi
    >
      {errore && (
        <div role="alert" className={`${alertErrorClass} mb-4`}>
          {t('common.error_generic')}
        </div>
      )}
      <p role="status" className="-mt-2 mb-4 text-sm text-gray-700 dark:text-gray-300">
        {voci.length === 0
          ? t('clienti.dettaglio.da_incassare.vuoto')
          : t('dashboard.da_incassare.riepilogo', { count: voci.length, totale: formatValuta(totale) })}
      </p>
      {voci.length > 0 && (
        <div className="-mx-6 max-h-96 overflow-y-auto">
          <table
            className="w-full border-separate border-spacing-0"
            aria-label={t('clienti.dettaglio.da_incassare.tabella')}
          >
            <thead className={`${theadClass} sticky top-0`}>
              <tr>
                <th scope="col" className={thClass}>{t('dashboard.da_incassare.colonne.voce')}</th>
                <th scope="col" className={thCentroClass}>{t('clienti.dettaglio.stato')}</th>
                <th scope="col" className={thCentroClass}>{t('dashboard.da_incassare.colonne.importo')}</th>
                <th scope="col" className={thClass}>
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {voci.map((v) => (
                <tr key={`${v.tipo}-${v.id}`}>
                  <td className={`${tdClass} [overflow-wrap:anywhere]`}>
                    <span className="font-semibold">{v.nome}</span>
                    <span className="block tabular-nums whitespace-nowrap text-gray-600 dark:text-gray-400">
                      {formatData(v.data_inizio)} – {formatData(v.data_scadenza)}
                    </span>
                  </td>
                  <td className={tdCentroClass}>
                    <Badge variant={v.inCorso ? 'success' : 'neutral'}>{v.stato}</Badge>
                  </td>
                  <td className={`${tdCentroClass} tabular-nums whitespace-nowrap`}>{formatValuta(v.prezzo)}</td>
                  <td className={`${tdDestraClass} whitespace-nowrap`}>
                    <button
                      type="button"
                      onClick={() => void segna(v, 'pagato')}
                      aria-label={t('clienti.dettaglio.da_incassare.segna_pagato_aria', {
                        nome: v.nome,
                        data: formatData(v.data_inizio),
                      })}
                      className={`${linkClass} min-h-10`}
                    >
                      {t('abbonamenti.segna_pagato')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className={piedeFinestraClass}>
        <Button onClick={onClose}>{t('common.close')}</Button>
      </div>
      {/* Dentro la finestra, così «Annulla» si raggiunge anche da tastiera */}
      {pagata && (
        <Snackbar
          message={t('clienti.dettaglio.da_incassare.segnata', { nome: pagata.nome })}
          azione={{ testo: t('common.cancel'), onClick: () => void segna(pagata, 'da_incassare') }}
          onClose={chiudiNotifica}
          closeLabel={t('common.close')}
          autoDismissMs={6000}
        />
      )}
    </Modal>
  )
}
