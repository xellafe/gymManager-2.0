import React from 'react'
import { useTranslation } from 'react-i18next'
import type { CertificatoRow, StatoCertificato } from '../../../../../types/shared'
import { formatData } from '../../../utils/formato'
import MenuAzioni from '../../ui/MenuAzioni'
import Section from '../../ui/Section'

interface SezioneCertificatoProps {
  certificato: CertificatoRow | null
  stato: StatoCertificato | null
  anonimizzato: boolean
  /** Aggiunge il certificato, o lo aggiorna se c'è già. */
  onAggiorna: () => void
  onRimuovi: () => void
}

export default function SezioneCertificato({
  certificato,
  stato,
  anonimizzato,
  onAggiorna,
  onRimuovi,
}: SezioneCertificatoProps): React.JSX.Element {
  const { t } = useTranslation()

  return (
    <Section
      title={t('clienti.dettaglio.sezione_certificato')}
      // Il pulsante «⋯» non deve alzare la testata rispetto agli altri riquadri di destra
      className="[&>div:first-child]:py-2 [&>div:first-child]:min-h-14"
      actions={
        !anonimizzato && (
          <MenuAzioni
            etichetta={t('clienti.certificato.azioni')}
            data-testid="btn-azioni-certificato"
            voci={
              certificato
                ? [
                    { label: t('clienti.certificato.aggiorna'), onClick: onAggiorna },
                    { label: t('clienti.certificato.rimuovi'), onClick: onRimuovi, pericolosa: true },
                  ]
                : [{ label: t('clienti.certificato.aggiungi'), onClick: onAggiorna }]
            }
          />
        )
      }
    >
      {certificato ? (
        <>
          <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
            {t(`clienti.certificato.tipo_${certificato.tipo}`)}
          </p>
          <p className="mt-1 text-sm tabular-nums text-gray-600 dark:text-gray-400">
            {t(stato === 'scaduto' ? 'clienti.certificato.scaduto_il' : 'clienti.certificato.scade_il', {
              data: formatData(certificato.data_scadenza),
            })}
          </p>
        </>
      ) : (
        <p className="text-sm text-gray-600 dark:text-gray-400">{t('clienti.dettaglio.nessun_certificato')}</p>
      )}
    </Section>
  )
}
