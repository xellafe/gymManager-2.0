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
  onVediSenzaRicevuta: () => void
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
  onVediSenzaRicevuta,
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
                valore={incassi ? formatValuta(incassi.incassato) : '—'}
                dettaglio={t('dashboard.andamento.incassato_dettaglio')}
                azione={incassi ? <StatoRicevute incassi={incassi} onVedi={onVediSenzaRicevuta} /> : undefined}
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

/**
 * Sotto l'incassato: dice se ogni pagamento del periodo ha la sua ricevuta. Un pagamento senza
 * ricevuta è lecito (pagamenti gestiti altrove), quindi è un avviso e non un errore.
 */
function StatoRicevute({
  incassi,
  onVedi,
}: {
  incassi: IncassiPeriodo
  onVedi: () => void
}): React.JSX.Element | null {
  const { t } = useTranslation()

  if (incassi.senza_ricevuta_voci > 0) {
    return (
      <span className="flex flex-wrap items-center gap-x-2 text-sm">
        <span className="inline-flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300">
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 6a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 6zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
          </svg>
          {t('dashboard.andamento.senza_ricevuta', {
            count: incassi.senza_ricevuta_voci,
            importo: formatValuta(incassi.senza_ricevuta_totale),
          })}
        </span>
        <button
          type="button"
          onClick={onVedi}
          className="min-h-8 font-medium text-primary-700 dark:text-primary-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded"
        >
          {t('dashboard.andamento.vedi_senza_ricevuta')}
        </button>
      </span>
    )
  }

  if (incassi.incassato > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 min-h-8 text-sm text-green-700 dark:text-green-400">
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
        </svg>
        {t('dashboard.andamento.tutti_con_ricevuta')}
      </span>
    )
  }

  return null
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
