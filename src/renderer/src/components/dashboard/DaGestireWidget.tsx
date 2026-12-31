import React from 'react'
import { useTranslation } from 'react-i18next'
import type { WidgetIndicatori } from '../../../../types/shared'
import Section from '../ui/Section'
import Badge, { type BadgeVariant } from '../ui/Badge'
import Chevron from './Chevron'
import { formatValuta } from '../../utils/formato'

interface DaGestireWidgetProps {
  data: WidgetIndicatori
  giorniCert: number
  giorniIsc: number
  giorniAbb: number
  /** Assente se la voce non ha un elenco da aprire (es. widget Scadenze nascosto). */
  onCertificatiScaduti?: () => void
  onCertificatiInScadenza?: () => void
  onIscrizioniInScadenza?: () => void
  onAbbonamentiInScadenza?: () => void
  onDaRinnovare: () => void
  onDaIncassare: () => void
}

interface Riga {
  id: string
  etichetta: string
  dettaglio: string
  conteggio: number
  valore: string
  variante: BadgeVariant
  onClick?: () => void
}

/**
 * Ciò che richiede un intervento, in ordine di urgenza. Ogni riga dice quanti casi ci sono,
 * con colore per stato (rosso = già scaduto, giallo = da fare a breve) e apre il loro elenco.
 */
export default function DaGestireWidget({
  data,
  giorniCert,
  giorniIsc,
  giorniAbb,
  onCertificatiScaduti,
  onCertificatiInScadenza,
  onIscrizioniInScadenza,
  onAbbonamentiInScadenza,
  onDaRinnovare,
  onDaIncassare,
}: DaGestireWidgetProps): React.JSX.Element {
  const { t } = useTranslation()

  const righe: Riga[] = [
    {
      id: 'cert-scaduti',
      etichetta: t('dashboard.da_gestire.cert_scaduti'),
      dettaglio: t('dashboard.da_gestire.cert_scaduti_dettaglio'),
      conteggio: data.certificati_scaduti,
      valore: String(data.certificati_scaduti),
      variante: 'danger',
      onClick: onCertificatiScaduti,
    },
    {
      id: 'cert-in-scadenza',
      etichetta: t('dashboard.da_gestire.cert_in_scadenza'),
      dettaglio: t('dashboard.da_gestire.entro_giorni', { count: giorniCert }),
      conteggio: data.certificati_in_scadenza,
      valore: String(data.certificati_in_scadenza),
      variante: 'warning',
      onClick: onCertificatiInScadenza,
    },
    {
      id: 'iscrizioni-in-scadenza',
      etichetta: t('dashboard.da_gestire.iscrizioni_in_scadenza'),
      dettaglio: t('dashboard.da_gestire.entro_giorni', { count: giorniIsc }),
      conteggio: data.iscrizioni_in_scadenza,
      valore: String(data.iscrizioni_in_scadenza),
      variante: 'warning',
      onClick: onIscrizioniInScadenza,
    },
    {
      id: 'abbonamenti-in-scadenza',
      etichetta: t('dashboard.da_gestire.abbonamenti_in_scadenza'),
      dettaglio: t('dashboard.da_gestire.entro_giorni', { count: giorniAbb }),
      conteggio: data.abbonamenti_in_scadenza,
      valore: String(data.abbonamenti_in_scadenza),
      variante: 'warning',
      onClick: onAbbonamentiInScadenza,
    },
    {
      id: 'da-rinnovare',
      etichetta: t('dashboard.da_gestire.da_rinnovare'),
      dettaglio: t('dashboard.da_gestire.da_rinnovare_dettaglio'),
      conteggio: data.da_rinnovare,
      valore: String(data.da_rinnovare),
      variante: 'warning',
      onClick: onDaRinnovare,
    },
    {
      id: 'da-incassare',
      etichetta: t('dashboard.da_gestire.da_incassare'),
      dettaglio: t('dashboard.da_gestire.da_incassare_dettaglio'),
      conteggio: data.incassi_da_incassare > 0 ? 1 : 0,
      valore: formatValuta(data.incassi_da_incassare),
      variante: 'warning',
      onClick: onDaIncassare,
    },
  ]

  const tuttoInRegola = righe.every((r) => r.conteggio === 0)

  return (
    <Section title={t('dashboard.da_gestire.titolo')} flush data-testid="widget-da-gestire">
      {tuttoInRegola ? (
        <p className="flex items-center gap-2 px-6 py-6 text-sm text-green-800 dark:text-green-300">
          <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {t('dashboard.da_gestire.tutto_in_regola')}
        </p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {righe.map((riga) => (
            <li key={riga.id}>
              <RigaDaGestire riga={riga} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

function RigaDaGestire({ riga }: { riga: Riga }): React.JSX.Element {
  const attiva = riga.conteggio > 0
  const cliccabile = attiva && riga.onClick !== undefined

  const contenuto = (
    <>
      <span className="min-w-0 flex-1">
        <span
          className={[
            'block text-sm font-medium',
            attiva ? 'text-gray-900 dark:text-gray-100' : 'text-gray-600 dark:text-gray-300',
          ].join(' ')}
        >
          {riga.etichetta}
        </span>
        <span className="block text-xs text-gray-600 dark:text-gray-300">{riga.dettaglio}</span>
      </span>
      {attiva ? (
        <Badge variant={riga.variante} className="tabular-nums text-sm">
          {riga.valore}
        </Badge>
      ) : (
        <span className="text-sm text-gray-600 dark:text-gray-300 tabular-nums">{riga.valore}</span>
      )}
      {cliccabile ? <Chevron /> : <span className="w-4 shrink-0" aria-hidden="true" />}
    </>
  )

  const classeBase = 'w-full flex items-center gap-4 px-6 py-3 min-h-14 text-left'

  if (cliccabile) {
    return (
      <button
        type="button"
        onClick={riga.onClick}
        data-testid={`da-gestire-${riga.id}`}
        className={`group ${classeBase} hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500`}
      >
        {contenuto}
      </button>
    )
  }

  return (
    <div className={classeBase} data-testid={`da-gestire-${riga.id}`}>
      {contenuto}
    </div>
  )
}
