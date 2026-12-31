import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { DashboardPeriodo, TipoPeriodo } from './types'
import { formatData } from '../../utils/formato'
import Tendina from '../ui/Tendina'
import { selectBase } from '../ui/form-classes'
import PeriodoPersonalizzatoDialog from './PeriodoPersonalizzatoDialog'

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
 * L'intervallo in vigore e il menu dei periodi. «Personalizzato…» non cambia nulla da sé:
 * apre la finestra delle date, anche quando il periodo è già personalizzato.
 */
export default function PeriodSelector({ periodo, onPeriodoChange }: PeriodSelectorProps): React.JSX.Element {
  const { t } = useTranslation()
  const [aperta, setAperta] = useState(false)

  const etichette: Record<TipoPeriodo, string> = {
    mese_corrente: t('dashboard.periodo.questo_mese'),
    ultimi_30: t('dashboard.periodo.ultimi_30'),
    anno_corrente: t('dashboard.periodo.quest_anno'),
    personalizzato: t('dashboard.periodo.personalizzato'),
  }

  function scegli(valore: string): void {
    const tipo = valore as TipoPeriodo
    if (tipo === 'personalizzato') setAperta(true)
    else onPeriodoChange(calcolaPeriodo(tipo))
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-4">
      <p className="text-sm text-gray-600 dark:text-gray-400 tabular-nums">
        {t('dashboard.periodo.intervallo', { dal: formatData(periodo.dal), al: formatData(periodo.al) })}
      </p>
      {/* Posto di larghezza fissa: cambiando voce si muove solo il bordo sinistro del campo */}
      <div className="flex w-[10.5rem] justify-end">
        <Tendina
          value={periodo.tipo}
          onChange={scegli}
          opzioni={OPZIONI.map((tipo) => ({
            value: tipo,
            label: etichette[tipo],
            testId: `periodo-${tipo}`,
            ripetibile: tipo === 'personalizzato',
          }))}
          aria-label={t('common.seleziona_periodo')}
          data-testid="periodo-select"
          allineaDestra
          // Le voci non scelte non occupano spazio: il campo è largo quanto quella scelta
          className={`${selectBase} [&_.invisible]:hidden`}
        />
      </div>
      {aperta && (
        <PeriodoPersonalizzatoDialog
          dal={periodo.dal}
          al={periodo.al}
          onApplica={(dal, al) => onPeriodoChange({ tipo: 'personalizzato', dal, al })}
          onClose={() => setAperta(false)}
        />
      )}
    </div>
  )
}
