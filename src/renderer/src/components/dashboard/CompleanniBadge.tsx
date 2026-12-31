import React from 'react'
import { useTranslation } from 'react-i18next'
import type { CompleannoDellaSett } from '../../../../types/shared'
import Section from '../ui/Section'
import Chevron from './Chevron'
import NomeTagliato from './NomeTagliato'
import { formatNomeCliente } from '../../utils/dominio'

interface CompleanniBadgeProps {
  clienti: CompleannoDellaSett[]
  onNavigateCliente: (clienteId: number) => void
}

/** gg/mm di una data, per confrontarla con il giorno_mese dei compleanni. */
function giornoMese(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
}

/** Compleanni dei prossimi 7 giorni (oggi compreso); ogni nome apre la scheda del cliente. */
export default function CompleanniBadge({
  clienti,
  onNavigateCliente,
}: CompleanniBadgeProps): React.JSX.Element {
  const { t } = useTranslation()
  const oggi = new Date()
  const domani = new Date(oggi)
  domani.setDate(oggi.getDate() + 1)
  const ggOggi = giornoMese(oggi)
  const ggDomani = giornoMese(domani)

  return (
    <Section title={t('dashboard.compleanni.titolo')} flush data-testid="widget-compleanni">
      {clienti.length === 0 ? (
        <p className="px-6 py-6 text-sm text-gray-600 dark:text-gray-400">{t('dashboard.compleanni.vuoto')}</p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {clienti.map((cliente) => (
            <li key={cliente.cliente_id}>
              <button
                type="button"
                onClick={() => onNavigateCliente(cliente.cliente_id)}
                className="group w-full min-h-14 flex items-center gap-4 px-6 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500"
              >
                <span className="flex-1 min-w-0">
                  <NomeTagliato
                    testo={formatNomeCliente(cliente)}
                    className="font-semibold text-gray-900 dark:text-gray-100"
                  />
                </span>
                <span className="text-gray-600 dark:text-gray-400 tabular-nums">
                  {cliente.giorno_mese === ggOggi
                    ? t('dashboard.compleanni.oggi')
                    : cliente.giorno_mese === ggDomani
                      ? t('dashboard.compleanni.domani')
                      : cliente.giorno_mese}
                </span>
                <Chevron />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
