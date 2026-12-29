import React from 'react'
import { useTranslation } from 'react-i18next'
import type { IncassiPeriodo, NuoviTesseramenti } from '../../../../types/shared'
import type { DashboardPeriodo } from './types'
import Section from '../ui/Section'
import Spinner from '../ui/Spinner'
import PeriodSelector from './PeriodSelector'
import { formatValuta } from '../../utils/formato'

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

const linkClass =
  'inline-flex items-center min-h-8 text-sm font-medium text-primary-700 dark:text-primary-400 hover:underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded'

/**
 * Numeri del periodo scelto, con il selettore accanto ai soli dati che governa.
 * Incassato e ricevute stanno affiancati perché si leggono insieme: sotto la coppia si dice
 * se ogni pagamento ha la sua ricevuta. Le nuove iscrizioni sono un dato a parte.
 */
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
  const entrambi = mostraIncassi && mostraIscrizioni

  return (
    <Section title={t('dashboard.andamento.titolo')} data-testid="widget-andamento">
      <PeriodSelector
        periodo={periodo}
        onPeriodoChange={onPeriodoChange}
        stato={inCaricamento ? <Spinner label={null} /> : null}
      />

      <div
        className={[
          'mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 grid gap-6 transition-opacity',
          entrambi ? 'lg:grid-cols-[2fr_1fr] lg:gap-0' : '',
          inCaricamento ? 'opacity-60' : '',
        ].join(' ')}
        aria-busy={inCaricamento}
      >
        {mostraIncassi && (
          <div className={entrambi ? 'lg:pr-8' : ''}>
            <dl className="grid grid-cols-2 gap-6">
              <Cifra
                etichetta={t('dashboard.andamento.incassato')}
                valore={incassi ? formatValuta(incassi.incassato) : '—'}
                dettaglio={t('dashboard.andamento.incassato_dettaglio')}
              />
              <Cifra
                etichetta={t('dashboard.andamento.ricevute')}
                valore={incassi ? formatValuta(incassi.totale_ricevute) : '—'}
                dettaglio={incassi ? t('dashboard.andamento.ricevute_conteggio', { count: incassi.ricevute_emesse }) : ''}
                azione={
                  incassi && incassi.ricevute_emesse > 0 ? (
                    <button type="button" onClick={onVediRicevute} className={linkClass}>
                      {t('dashboard.andamento.vedi_ricevute')}
                    </button>
                  ) : undefined
                }
              />
            </dl>
            {incassi && <StatoRicevute incassi={incassi} onVedi={onVediSenzaRicevuta} />}
          </div>
        )}

        {mostraIscrizioni && (
          <dl
            className={
              entrambi
                ? 'pt-6 border-t border-gray-100 dark:border-gray-800 lg:pt-0 lg:pl-8 lg:border-t-0 lg:border-l lg:border-gray-200 lg:dark:border-gray-700'
                : ''
            }
          >
            <Cifra
              etichetta={t('dashboard.andamento.nuove_iscrizioni')}
              valore={nuoveIscrizioni ? String(nuoveIscrizioni.totale) : '—'}
              dettaglio={t('dashboard.andamento.nuove_iscrizioni_dettaglio')}
            />
          </dl>
        )}
      </div>
    </Section>
  )
}

/**
 * Sotto la coppia incassato/ricevute, solo quando qualche pagamento del periodo non ha ancora
 * la ricevuta: è ciò che fa divergere le due cifre. Se tutto corrisponde non si mostra nulla.
 * Un pagamento senza ricevuta è lecito (pagamenti gestiti altrove), quindi è un avviso e non
 * un errore; lo stato è scritto, non affidato al solo colore.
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
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-2">
        <p className="flex items-center gap-2 text-sm font-medium text-amber-900 dark:text-amber-200">
          <svg className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 6a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 6zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
          </svg>
          {t('dashboard.andamento.senza_ricevuta', {
            count: incassi.senza_ricevuta_voci,
            importo: formatValuta(incassi.senza_ricevuta_totale),
          })}
        </p>
        <button
          type="button"
          onClick={onVedi}
          className="inline-flex items-center min-h-8 text-sm font-semibold text-amber-900 dark:text-amber-200 underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded"
        >
          {t('dashboard.andamento.vedi_senza_ricevuta')}
        </button>
      </div>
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
    <div className="min-w-0">
      <dt className="text-sm font-medium text-gray-700 dark:text-gray-200">{etichetta}</dt>
      <dd className="mt-1 text-3xl font-semibold tracking-tight text-gray-900 dark:text-gray-50 tabular-nums">{valore}</dd>
      <dd className="flex flex-wrap items-center gap-x-3 text-sm text-gray-600 dark:text-gray-300">
        <span className="min-h-8 inline-flex items-center">{dettaglio}</span>
        {azione}
      </dd>
    </div>
  )
}
