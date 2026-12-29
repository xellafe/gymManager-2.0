import React, { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { DashboardPeriodo, TipoPeriodo } from './types'
import { inputBase } from '../ui/form-classes'
import { formatData } from '../../utils/formato'

interface PeriodSelectorProps {
  periodo: DashboardPeriodo
  onPeriodoChange: (periodo: DashboardPeriodo) => void
  /** Accanto al periodo, es. l'indicatore di caricamento. */
  stato?: React.ReactNode
}

const OPZIONI: TipoPeriodo[] = ['mese_corrente', 'ultimi_30', 'anno_corrente', 'personalizzato']

function toIso(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Date di inizio e fine di un periodo relativo, calcolate su oggi. */
export function calcolaPeriodo(tipo: Exclude<TipoPeriodo, 'personalizzato'>, oggi = new Date()): DashboardPeriodo {
  const al = toIso(oggi)
  if (tipo === 'mese_corrente') {
    return { tipo, dal: toIso(new Date(oggi.getFullYear(), oggi.getMonth(), 1)), al }
  }
  if (tipo === 'ultimi_30') {
    const d = new Date(oggi)
    d.setDate(d.getDate() - 30)
    return { tipo, dal: toIso(d), al }
  }
  return { tipo, dal: `${oggi.getFullYear()}-01-01`, al }
}

/** Periodo con cui si apre la dashboard: il mese corrente. */
export function periodoPredefinito(): DashboardPeriodo {
  return calcolaPeriodo('mese_corrente')
}

/**
 * Riga del periodo dei dati di andamento: a sinistra i periodi pronti (pulsanti a commutazione,
 * aria-pressed), a destra l'intervallo in vigore, così ciò che cambia sta accanto a ciò che si preme. Con «Personalizzato» il testo dell'intervallo
 * diventa le due date da modificare, nello stesso punto: niente seconda riga né doppioni.
 * L'intervallo personalizzato si applica solo se valido.
 */
export default function PeriodSelector({
  periodo,
  onPeriodoChange,
  stato,
}: PeriodSelectorProps): React.JSX.Element {
  const { t } = useTranslation()
  const idBase = useId()
  const idErrore = `${idBase}-errore`

  // Bozza dell'intervallo personalizzato: si propaga solo quando è valido
  const [dal, setDal] = useState(periodo.dal)
  const [al, setAl] = useState(periodo.al)
  useEffect(() => {
    setDal(periodo.dal)
    setAl(periodo.al)
  }, [periodo.dal, periodo.al])

  const errore = !dal || !al
    ? t('dashboard.periodo.errore_date')
    : dal > al
      ? t('dashboard.periodo.errore_intervallo')
      : null

  function scegliTipo(tipo: TipoPeriodo): void {
    if (tipo === 'personalizzato') {
      onPeriodoChange({ tipo, dal: periodo.dal, al: periodo.al })
    } else {
      onPeriodoChange(calcolaPeriodo(tipo))
    }
  }

  function aggiornaBozza(nuovoDal: string, nuovoAl: string): void {
    setDal(nuovoDal)
    setAl(nuovoAl)
    if (nuovoDal && nuovoAl && nuovoDal <= nuovoAl) {
      onPeriodoChange({ tipo: 'personalizzato', dal: nuovoDal, al: nuovoAl })
    }
  }

  const etichette: Record<TipoPeriodo, string> = {
    mese_corrente: t('dashboard.periodo.questo_mese'),
    ultimi_30: t('dashboard.periodo.ultimi_30'),
    anno_corrente: t('dashboard.periodo.quest_anno'),
    personalizzato: t('dashboard.periodo.personalizzato'),
  }

  const campoData = `${inputBase} py-1.5 w-40`
  const intervallo = t('dashboard.periodo.intervallo', { dal: formatData(periodo.dal), al: formatData(periodo.al) })

  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      {/* A sinistra i periodi pronti: si sceglie qui, e l'effetto si vede subito accanto */}
      <div
        className="inline-flex flex-wrap rounded-lg bg-gray-100 dark:bg-gray-800 p-1 gap-1"
        role="group"
        aria-label={t('common.seleziona_periodo')}
      >
        {OPZIONI.map((opzione) => {
          const attivo = periodo.tipo === opzione
          return (
            <button
              key={opzione}
              type="button"
              aria-pressed={attivo}
              data-testid={`periodo-${opzione}`}
              onClick={() => scegliTipo(opzione)}
              className={[
                'min-h-8 px-3 rounded-md text-sm font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
                attivo
                  ? 'bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 shadow-sm'
                  : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100',
              ].join(' ')}
            >
              {etichette[opzione]}
            </button>
          )
        })}
      </div>

      {/* A destra il periodo in vigore: testo per i periodi pronti, date modificabili per il personalizzato */}
      <div className="flex flex-col items-end gap-1 ml-auto">
        <div className="flex flex-wrap items-center justify-end gap-2 min-h-10 text-sm font-medium text-gray-700 dark:text-gray-200 tabular-nums">
          {/* Prima delle date: allineate a destra, così restano ferme quando compare */}
          {stato}
          <svg className="w-4 h-4 shrink-0 text-gray-500 dark:text-gray-400" fill="none" viewBox="0 0 24 24" strokeWidth={1.75} stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
          </svg>
          {periodo.tipo === 'personalizzato' ? (
            <>
              <label htmlFor={`${idBase}-dal`}>{t('dashboard.periodo.dal')}</label>
              <input
                id={`${idBase}-dal`}
                type="date"
                value={dal}
                onChange={(e) => aggiornaBozza(e.target.value, al)}
                aria-invalid={errore !== null}
                aria-describedby={errore ? idErrore : undefined}
                className={campoData}
              />
              <label htmlFor={`${idBase}-al`}>{t('dashboard.periodo.al')}</label>
              <input
                id={`${idBase}-al`}
                type="date"
                value={al}
                onChange={(e) => aggiornaBozza(dal, e.target.value)}
                aria-invalid={errore !== null}
                aria-describedby={errore ? idErrore : undefined}
                className={campoData}
              />
            </>
          ) : (
            <span>{intervallo}</span>
          )}
        </div>
        {periodo.tipo === 'personalizzato' && errore && (
          <p id={idErrore} className="text-right text-sm text-red-700 dark:text-red-400" role="alert">
            {errore}
          </p>
        )}
      </div>
    </div>
  )
}
