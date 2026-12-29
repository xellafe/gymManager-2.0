import React from 'react'
import { useTranslation } from 'react-i18next'
import type { IncassiPeriodo, NuoviTesseramenti } from '../../../../types/shared'
import type { DashboardPeriodo } from './types'
import Section from '../ui/Section'
import Spinner from '../ui/Spinner'
import PeriodSelector from './PeriodSelector'
import { formatData, formatValuta } from '../../utils/formato'

interface AndamentoWidgetProps {
  periodo: DashboardPeriodo
  onPeriodoChange: (periodo: DashboardPeriodo) => void
  incassi: IncassiPeriodo | null
  nuoveIscrizioni: NuoviTesseramenti | null
  mostraIncassi: boolean
  mostraIscrizioni: boolean
  inCaricamento: boolean
  onVediRicevute: () => void
}

/** Numeri del periodo scelto: il selettore sta qui, accanto ai soli dati che governa. */
export default function AndamentoWidget({
  periodo,
  onPeriodoChange,
  incassi,
  nuoveIscrizioni,
  mostraIncassi,
  mostraIscrizioni,
  inCaricamento,
  onVediRicevute,
}: AndamentoWidgetProps): React.JSX.Element {
  const { t } = useTranslation()

  return (
    <Section title={t('dashboard.andamento.titolo')} data-testid="widget-andamento">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-sm text-gray-600 dark:text-gray-300 pt-1.5 tabular-nums">
          {t('dashboard.periodo.intervallo', { dal: formatData(periodo.dal), al: formatData(periodo.al) })}
        </p>
        <PeriodSelector periodo={periodo} onPeriodoChange={onPeriodoChange} />
      </div>

      <div className="relative mt-4">
        {inCaricamento && (
          <Spinner label={null} className="absolute right-0 -top-1" />
        )}
        <dl
          className={[
            'grid gap-4 sm:grid-cols-3 sm:gap-0 sm:divide-x divide-gray-200 dark:divide-gray-700',
            inCaricamento ? 'opacity-60' : '',
          ].join(' ')}
          aria-busy={inCaricamento}
        >
          {mostraIncassi && (
            <>
              <Cifra
                etichetta={t('dashboard.andamento.incassato')}
                valore={incassi ? formatValuta(incassi.totale_pagato) : '—'}
                dettaglio={t('dashboard.andamento.incassato_dettaglio')}
              />
              <Cifra
                etichetta={t('dashboard.andamento.ricevute')}
                valore={incassi ? String(incassi.ricevute_emesse) : '—'}
                dettaglio={incassi
                  ? t('dashboard.andamento.ricevute_dettaglio', { importo: formatValuta(incassi.totale_ricevute) })
                  : ''}
                azione={
                  <button
                    type="button"
                    onClick={onVediRicevute}
                    className="min-h-8 text-sm font-medium text-primary-700 dark:text-primary-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded"
                  >
                    {t('dashboard.andamento.vedi_ricevute')}
                  </button>
                }
              />
            </>
          )}
          {mostraIscrizioni && (
            <Cifra
              etichetta={t('dashboard.andamento.nuove_iscrizioni')}
              valore={nuoveIscrizioni ? String(nuoveIscrizioni.totale) : '—'}
              dettaglio={t('dashboard.andamento.nuove_iscrizioni_dettaglio')}
            />
          )}
        </dl>
      </div>
    </Section>
  )
}

function Cifra({
  etichetta,
  valore,
  dettaglio,
  azione,
}: {
  etichetta: string
  valore: string
  dettaglio: string
  azione?: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="sm:px-5 sm:first:pl-0 sm:last:pr-0">
      <dt className="text-sm text-gray-600 dark:text-gray-300">{etichetta}</dt>
      <dd className="mt-1 text-2xl font-semibold text-gray-900 dark:text-gray-100 tabular-nums">{valore}</dd>
      <dd className="text-xs text-gray-600 dark:text-gray-300">{dettaglio}</dd>
      {azione && <dd className="mt-1">{azione}</dd>}
    </div>
  )
}
