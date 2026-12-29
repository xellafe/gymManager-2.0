import React, { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { DashboardPeriodo, TipoPeriodo } from './types'
import { inputBase } from '../ui/form-classes'

interface PeriodSelectorProps {
  periodo: DashboardPeriodo
  onPeriodoChange: (periodo: DashboardPeriodo) => void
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
 * Scelta del periodo dei dati di andamento. Pulsanti a commutazione (aria-pressed),
 * raggiungibili con Tab; l'intervallo personalizzato si applica solo se valido.
 */
export default function PeriodSelector({
  periodo,
  onPeriodoChange,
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

  const campoData = `${inputBase} py-1.5`

  return (
    <div className="flex flex-col items-end gap-2">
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
                  ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 shadow-sm'
                  : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100',
              ].join(' ')}
            >
              {etichette[opzione]}
            </button>
          )
        })}
      </div>

      {periodo.tipo === 'personalizzato' && (
        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-600 dark:text-gray-300" htmlFor={`${idBase}-dal`}>
              {t('dashboard.periodo.dal')}
            </label>
            <input
              id={`${idBase}-dal`}
              type="date"
              value={dal}
              onChange={(e) => aggiornaBozza(e.target.value, al)}
              aria-invalid={errore !== null}
              aria-describedby={errore ? idErrore : undefined}
              className={campoData}
            />
            <label className="text-sm text-gray-600 dark:text-gray-300" htmlFor={`${idBase}-al`}>
              {t('dashboard.periodo.al')}
            </label>
            <input
              id={`${idBase}-al`}
              type="date"
              value={al}
              onChange={(e) => aggiornaBozza(dal, e.target.value)}
              aria-invalid={errore !== null}
              aria-describedby={errore ? idErrore : undefined}
              className={campoData}
            />
          </div>
          {errore && (
            <p id={idErrore} className="text-sm text-red-700 dark:text-red-400" role="alert">
              {errore}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
