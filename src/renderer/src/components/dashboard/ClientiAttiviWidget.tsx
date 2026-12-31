import React from 'react'
import { useTranslation } from 'react-i18next'
import type { AbbonamentoPerTipo } from '../../../../types/shared'
import Section from '../ui/Section'
import Button from '../ui/Button'

interface ClientiAttiviWidgetProps {
  /** null se il conteggio non è da mostrare (widget «Da gestire» spento). */
  clientiAttivi: number | null
  /** null se la distribuzione non è da mostrare (widget «Abbonamenti» spento). */
  abbonamenti: AbbonamentoPerTipo[] | null
  onVediClienti: () => void
  onVediPerTipo: (tipoId: number) => void
}

const COLORE_NEUTRO = '#6b7280'

/** Situazione dei clienti: quanti sono attivi e come si distribuiscono gli abbonamenti. */
export default function ClientiAttiviWidget({
  clientiAttivi,
  abbonamenti,
  onVediClienti,
  onVediPerTipo,
}: ClientiAttiviWidgetProps): React.JSX.Element {
  const { t } = useTranslation()
  const max = abbonamenti && abbonamenti.length > 0 ? Math.max(...abbonamenti.map((a) => a.totale)) : 1

  return (
    <Section
      title={t('dashboard.clienti.titolo')}
      data-testid="widget-clienti-attivi"
      actions={
        <Button variant="ghost" size="sm" onClick={onVediClienti}>
          {t('dashboard.clienti.vedi_elenco')}
        </Button>
      }
    >
      {clientiAttivi !== null && (
        <p className="text-sm text-gray-700 dark:text-gray-200">
          <span className="text-3xl font-semibold tracking-tight text-gray-900 dark:text-gray-100 tabular-nums mr-2">
            {clientiAttivi}
          </span>
          {/* Il numero è a parte, in evidenza: la chiave porta solo il testo, al plurale giusto */}
          {t('dashboard.clienti.conteggio', { count: clientiAttivi })}
        </p>
      )}

      {abbonamenti !== null && (
        <div className={clientiAttivi !== null ? 'mt-6' : ''}>
          <h4 className="text-xs font-semibold text-gray-600 dark:text-gray-300 mb-2">
            {t('dashboard.clienti.per_tipo')}
          </h4>
          {abbonamenti.length === 0 ? (
            <p className="text-sm text-gray-600 dark:text-gray-300">{t('dashboard.clienti.nessun_abbonamento')}</p>
          ) : (
            <ul className="-mx-2">
              {abbonamenti.map((riga) => {
                const percentuale = max > 0 ? Math.round((riga.totale / max) * 100) : 0
                const colore = riga.colore || COLORE_NEUTRO
                return (
                  <li key={riga.tipo_abbonamento_id}>
                    <button
                      type="button"
                      onClick={() => onVediPerTipo(riga.tipo_abbonamento_id)}
                      aria-label={t('dashboard.clienti.tipo_aria', { nome: riga.nome, count: riga.totale })}
                      className="w-full min-h-10 px-2 py-2 text-left rounded-md hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                    >
                      <span className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: colore }} aria-hidden="true" />
                        <span className="flex-1 truncate text-sm text-gray-800 dark:text-gray-200">{riga.nome}</span>
                        <span className="text-sm font-semibold text-gray-900 dark:text-gray-100 tabular-nums">{riga.totale}</span>
                      </span>
                      <span className="mt-1 block h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden" aria-hidden="true">
                        <span className="block h-full rounded-full" style={{ width: `${percentuale}%`, backgroundColor: colore }} />
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </Section>
  )
}
