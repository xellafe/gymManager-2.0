import React from 'react'
import { useTranslation } from 'react-i18next'
import type { RicevutaRow } from '../../../../../types/shared'
import { formatData, formatValuta } from '../../../utils/formato'
import { numeroRicevuta } from '../../../utils/ricevute'
import Badge from '../../ui/Badge'
import MenuAzioni from '../../ui/MenuAzioni'
import Section from '../../ui/Section'
import Spinner from '../../ui/Spinner'
import {
  linkClass,
  tdCentroClass,
  tdClass,
  tdDestraClass,
  thCentroClass,
  thClass,
  thDestraClass,
  theadClass,
} from '../../ui/form-classes'

interface SezioneRicevuteProps {
  isLoading: boolean
  ricevute: RicevutaRow[]
  anonimizzato: boolean
  /** Ricevuta il cui PDF è in preparazione, e quella per cui è fallito. */
  pdfInCorso: number | null
  pdfErrore: number | null
  onVisualizza: (ricevuta: RicevutaRow) => void
  onScarica: (ricevuta: RicevutaRow) => void
  onAnnulla: (ricevuta: RicevutaRow) => void
  onVediTutte: () => void
}

export default function SezioneRicevute({
  isLoading,
  ricevute,
  anonimizzato,
  pdfInCorso,
  pdfErrore,
  onVisualizza,
  onScarica,
  onAnnulla,
  onVediTutte,
}: SezioneRicevuteProps): React.JSX.Element {
  const { t } = useTranslation()

  return (
    <Section
      title={t('clienti.dettaglio.sezione_ricevute')}
      titoloGrande
      flush
      data-testid="tab-ricevute"
      actions={
        // Il filtro cliente della pagina Ricevute propone solo clienti attivi
        !anonimizzato &&
        ricevute.length > 0 && (
          <button
            type="button"
            onClick={onVediTutte}
            aria-label={t('clienti.dettaglio.vedi_tutte_ricevute')}
            className={`${linkClass} min-h-10 text-sm`}
          >
            {t('clienti.dettaglio.vedi_tutte')}
          </button>
        )
      }
    >
      {isLoading ? (
        <div className="px-6 py-4">
          <Spinner />
        </div>
      ) : ricevute.length === 0 ? (
        <p className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">{t('ricevute.nessuna')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-0">
            <caption className="sr-only">{t('common.tabella_ricevute')}</caption>
            <thead className={theadClass}>
              <tr>
                <th scope="col" className={thClass}>{t('ricevute.colonne.numero')}</th>
                <th scope="col" className={thClass}>{t('ricevute.colonne.data')}</th>
                <th scope="col" className={thClass}>{t('ricevute.colonne.metodo')}</th>
                <th scope="col" className={thCentroClass}>{t('ricevute.colonne.stato')}</th>
                <th scope="col" className={thCentroClass}>{t('ricevute.colonne.importo')}</th>
                <th scope="col" className={thDestraClass}>
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {ricevute.map((r) => {
                const annullata = r.stato === 'annullata'
                const numero = numeroRicevuta(r)
                return (
                  <tr key={r.id} data-testid="ricevuta-id" data-id={r.id}>
                    <td className={`${tdClass} tabular-nums font-semibold whitespace-nowrap`}>
                      <span data-testid="numero-ricevuta">{numero}</span>
                    </td>
                    <td className={`${tdClass} tabular-nums whitespace-nowrap`}>{formatData(r.data_emissione)}</td>
                    <td className={tdClass}>
                      {t(`iscrizioni.metodo.${r.metodo_pagamento}`, { defaultValue: r.metodo_pagamento })}
                    </td>
                    <td className={tdCentroClass}>
                      <Badge variant={annullata ? 'danger' : 'neutral'}>{t(`ricevute.stato.${r.stato}`)}</Badge>
                    </td>
                    <td
                      className={`${tdCentroClass} tabular-nums whitespace-nowrap ${annullata ? 'line-through !text-gray-600 dark:!text-gray-400' : ''}`}
                    >
                      {formatValuta(r.totale)}
                    </td>
                    <td className={tdDestraClass}>
                      <div className="flex items-center justify-end gap-2">
                        {pdfErrore === r.id && (
                          <span role="alert" className="text-red-700 dark:text-red-400">
                            {t('ricevute.errore_pdf')}
                          </span>
                        )}
                        <MenuAzioni
                          etichetta={t('common.azioni_per', { nome: `${t('ricevute.colonne.numero')} ${numero}` })}
                          data-testid="btn-azioni-ricevuta"
                          voci={[
                            {
                              label: `${t('ricevute.azioni.visualizza')} ${t('common.apre_nuova_finestra')}`,
                              onClick: () => onVisualizza(r),
                              disabled: pdfInCorso === r.id,
                              'data-testid': 'btn-scarica-pdf',
                            },
                            {
                              label: t('ricevute.azioni.scarica'),
                              onClick: () => onScarica(r),
                              disabled: pdfInCorso === r.id,
                            },
                            ...(!annullata && !anonimizzato
                              ? [{ label: t('ricevute.azioni.annulla'), onClick: () => onAnnulla(r), pericolosa: true }]
                              : []),
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  )
}
