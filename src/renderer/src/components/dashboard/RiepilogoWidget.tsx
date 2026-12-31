import React, { useId } from 'react'
import { useTranslation } from 'react-i18next'
import type { DashboardPeriodo } from './types'
import PeriodSelector from './PeriodSelector'
import { linkClass } from '../ui/form-classes'
import { formatValuta } from '../../utils/formato'

interface RiepilogoWidgetProps {
  periodo: DashboardPeriodo
  onPeriodoChange: (periodo: DashboardPeriodo) => void
  /** I dati del periodo si stanno ricaricando: restano a schermo, attenuati. */
  inCaricamento: boolean
  mostraClientiAttivi: boolean
  mostraNuoviIscritti: boolean
  mostraIncassi: boolean
  clientiAttivi: number
  /** null finché il primo caricamento del periodo non è finito. */
  nuoviIscritti: number | null
  daIncassare: number
  voci: number
  incassato: number | null
  ricevute: number
  /** Pagamenti senza ricevuta da segnalare qui: 0 se li mostra già «Da gestire». */
  senzaRicevuta: number
  onVediSenzaRicevuta: () => void
  onVediClienti: () => void
  onVediVoci: () => void
  onVediRicevute: () => void
}

/** I numeri in cima alla pagina: scheda Clienti e scheda Incassi, con il menu del periodo. */
export default function RiepilogoWidget(props: RiepilogoWidgetProps): React.JSX.Element {
  const { t } = useTranslation()
  const id = useId()
  const mostraClienti = props.mostraClientiAttivi || props.mostraNuoviIscritti
  const delPeriodo = props.inCaricamento ? 'opacity-60' : ''

  return (
    <section aria-labelledby={id} aria-busy={props.inCaricamento} className="space-y-4" data-testid="widget-andamento">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 id={id} className="text-lg font-semibold tracking-tight text-gray-900 dark:text-gray-100">
          {t('dashboard.riepilogo.titolo')}
        </h3>
        <PeriodSelector periodo={props.periodo} onPeriodoChange={props.onPeriodoChange} />
      </div>

      <div
        className={`grid gap-6 max-[1199px]:gap-4 ${
          mostraClienti && props.mostraIncassi ? 'grid-cols-[minmax(0,2fr)_minmax(0,3fr)]' : 'grid-cols-1'
        }`}
      >
        {mostraClienti && (
          <Scheda
            titolo={t('dashboard.riepilogo.clienti')}
            data-testid="riepilogo-clienti"
            azione={
              props.mostraClientiAttivi && (
                <button
                  type="button"
                  onClick={props.onVediClienti}
                  aria-label={t('dashboard.riepilogo.vedi_elenco_aria')}
                  className={`${linkClass} text-sm`}
                >
                  {t('dashboard.riepilogo.vedi_elenco')}
                </button>
              )
            }
          >
            {props.mostraClientiAttivi && (
              <Numero valore={String(props.clientiAttivi)} etichetta={t('dashboard.riepilogo.clienti_attivi')} />
            )}
            {props.mostraNuoviIscritti && (
              <Numero
                valore={props.nuoviIscritti === null ? '—' : String(props.nuoviIscritti)}
                etichetta={t('dashboard.riepilogo.nuovi_iscritti')}
                className={delPeriodo}
              />
            )}
          </Scheda>
        )}

        {props.mostraIncassi && (
          <Scheda
            titolo={t('dashboard.riepilogo.incassi')}
            data-testid="riepilogo-incassi"
            sotto={
              props.senzaRicevuta > 0 && (
                <p className={`text-center text-sm text-gray-600 dark:text-gray-400 transition-opacity ${delPeriodo}`}>
                  {t('dashboard.riepilogo.senza_ricevuta', { count: props.senzaRicevuta })}
                  {' · '}
                  <button
                    type="button"
                    onClick={props.onVediSenzaRicevuta}
                    aria-label={t('dashboard.riepilogo.vedi_senza_ricevuta_aria')}
                    className={linkClass}
                  >
                    {t('dashboard.riepilogo.vedi_voci')}
                  </button>
                </p>
              )
            }
          >
            <Numero
              valore={formatValuta(props.daIncassare)}
              etichetta={t('dashboard.riepilogo.da_incassare')}
              colore="text-amber-700 dark:text-amber-400"
              dettaglio={t('dashboard.riepilogo.voci', { count: props.voci })}
              azione={props.voci > 0 ? { testo: t('dashboard.riepilogo.vedi_voci'), onClick: props.onVediVoci } : undefined}
            />
            <Numero
              valore={props.incassato === null ? '—' : formatValuta(props.incassato)}
              etichetta={t('dashboard.riepilogo.incassato')}
              className={delPeriodo}
              // Senza i dati del periodo la riga resta vuota: «0 ricevute» sarebbe falso
              dettaglio={props.incassato === null ? '' : t('dashboard.riepilogo.ricevute', { count: props.ricevute })}
              azione={
                props.ricevute > 0
                  ? {
                      testo: t('dashboard.riepilogo.vedi'),
                      nome: t('dashboard.riepilogo.vedi_ricevute_aria'),
                      onClick: props.onVediRicevute,
                    }
                  : undefined
              }
            />
          </Scheda>
        )}
      </div>
    </section>
  )
}

function Scheda({
  titolo,
  azione,
  children,
  sotto,
  'data-testid': dataTestId,
}: {
  titolo: string
  azione?: React.ReactNode
  children: React.ReactNode
  /** Riga a tutta larghezza sotto i numeri. */
  sotto?: React.ReactNode
  'data-testid': string
}): React.JSX.Element {
  return (
    <div className="card-riepilogo flex min-w-0 flex-col gap-4 p-6 max-[1199px]:p-4" data-testid={dataTestId}>
      <div className="flex items-center justify-between gap-4">
        <h4 className="text-base font-semibold text-gray-900 dark:text-gray-100">{titolo}</h4>
        {azione}
      </div>
      {/* Una colonna per numero: con uno solo resta al centro */}
      <div className="grid grid-flow-col auto-cols-fr gap-6 max-[1199px]:gap-4 text-center">{children}</div>
      {sotto}
    </div>
  )
}

interface NumeroProps {
  valore: string
  etichetta: string
  colore?: string
  className?: string
  dettaglio?: string
  azione?: { testo: string; nome?: string; onClick: () => void }
}

/** Numero grande con l'etichetta centrata sotto. */
function Numero({
  valore,
  etichetta,
  colore = 'text-gray-900 dark:text-gray-100',
  className = '',
  dettaglio,
  azione,
}: NumeroProps): React.JSX.Element {
  return (
    <div className={`min-w-0 transition-opacity ${className}`}>
      <p className={`text-3xl max-[1199px]:text-2xl font-semibold tracking-tight tabular-nums whitespace-nowrap ${colore}`}>
        {valore}
      </p>
      <p className="text-sm text-gray-600 dark:text-gray-400">{etichetta}</p>
      {dettaglio !== undefined && (
        <p className="min-h-5 text-sm text-gray-600 dark:text-gray-400">
          {dettaglio}
          {azione && (
            <>
              {' · '}
              <button type="button" onClick={azione.onClick} aria-label={azione.nome} className={linkClass}>
                {azione.testo}
              </button>
            </>
          )}
        </p>
      )}
    </div>
  )
}
