import React from 'react'
import { useTranslation } from 'react-i18next'
import type { AbbonamentoPerTipo } from '../../../../types/shared'
import Section from '../ui/Section'
import { coloreValido } from '../ui/PallinoColore'
import Chevron from './Chevron'
import NomeTagliato from './NomeTagliato'

interface AbbonamentiPerTipoWidgetProps {
  abbonamenti: AbbonamentoPerTipo[]
  onVediPerTipo: (tipoId: number) => void
}

const COLORE_NEUTRO = '#6b7280'

/** Come si distribuiscono gli abbonamenti attivi; ogni riga apre l'elenco dei clienti di quel tipo. */
export default function AbbonamentiPerTipoWidget({
  abbonamenti,
  onVediPerTipo,
}: AbbonamentiPerTipoWidgetProps): React.JSX.Element {
  const { t } = useTranslation()
  const max = Math.max(1, ...abbonamenti.map((a) => a.totale))

  return (
    <Section title={t('dashboard.abbonamenti.titolo')} flush data-testid="widget-abbonamenti">
      {abbonamenti.length === 0 ? (
        <p className="px-6 py-6 text-sm text-gray-600 dark:text-gray-400">{t('dashboard.abbonamenti.vuoto')}</p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {abbonamenti.map((riga) => {
            const colore = coloreValido(riga.colore) ? riga.colore : COLORE_NEUTRO
            return (
              <li key={riga.tipo_abbonamento_id}>
                <button
                  type="button"
                  onClick={() => onVediPerTipo(riga.tipo_abbonamento_id)}
                  aria-label={t('dashboard.abbonamenti.tipo_aria', { nome: riga.nome, count: riga.totale })}
                  className="group grid w-full min-h-14 grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_minmax(2rem,auto)_auto] items-center gap-4 px-6 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500"
                >
                  <span className="w-4 h-4 rounded-sm" style={{ backgroundColor: colore }} aria-hidden="true" />
                  <NomeTagliato testo={riga.nome} className="text-gray-900 dark:text-gray-100" />
                  <span className="h-2 overflow-hidden rounded-sm bg-gray-100 dark:bg-gray-800" aria-hidden="true">
                    <span
                      className="block h-full rounded-sm"
                      style={{ width: `${Math.round((riga.totale / max) * 100)}%`, backgroundColor: colore }}
                    />
                  </span>
                  <span className="text-right font-semibold text-gray-900 dark:text-gray-100 tabular-nums">
                    {riga.totale}
                  </span>
                  <Chevron />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}
