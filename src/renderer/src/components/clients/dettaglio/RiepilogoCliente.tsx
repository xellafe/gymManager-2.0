import React from 'react'
import { useTranslation } from 'react-i18next'
import type { IscrizioneClienteRow, StatoCertificato } from '../../../../../types/shared'
import { formatData, formatValuta } from '../../../utils/formato'
import Badge from '../../ui/Badge'
import ClientBadge from '../ClientBadge'
import { variantIscrizione } from './comuni'

interface RiepilogoClienteProps {
  minorenne: boolean
  /** Voci ancora da incassare (nomi), null finché non caricate. */
  daIncassare: { totale: number; voci: string[] } | null
  /** undefined finché non caricata. */
  iscrizione: IscrizioneClienteRow | null | undefined
  certificato: { stato: StatoCertificato | null; scadenza: string | null }
  /** Nomi degli abbonamenti attivi, null finché non caricati. */
  abbonamenti: string[] | null
}

const numeroClass = 'text-3xl max-[1199px]:text-2xl font-semibold tracking-tight tabular-nums whitespace-nowrap'

function Dato({
  etichetta,
  valore,
  sotto,
  'data-testid': dataTestId,
}: {
  etichetta: string
  valore: React.ReactNode
  sotto?: React.ReactNode
  'data-testid'?: string
}): React.JSX.Element {
  return (
    <div className="min-w-0 text-sm text-gray-600 dark:text-gray-400" data-testid={dataTestId}>
      <dt>{etichetta}</dt>
      <dd>
        <div className="flex items-center min-h-10 text-gray-900 dark:text-gray-100">{valore}</div>
        <div className="[overflow-wrap:anywhere]">{sotto}</div>
      </dd>
    </div>
  )
}

/** Fascia in cima alla scheda: quanto incassare, iscrizione, certificato e abbonamenti in corso. */
export default function RiepilogoCliente({
  minorenne,
  daIncassare,
  iscrizione,
  certificato,
  abbonamenti,
}: RiepilogoClienteProps): React.JSX.Element {
  const { t } = useTranslation()

  return (
    <dl
      className="card-riepilogo grid grid-cols-4 max-[1199px]:grid-cols-2 gap-6 p-6 max-[1199px]:p-4"
      data-testid="riepilogo-cliente"
    >
      {minorenne && (
        <div className="col-span-full">
          <dt className="sr-only">{t('clienti.dettaglio.eta_etichetta')}</dt>
          <dd>
            <Badge variant="info">{t('clienti.dettaglio.minorenne')}</Badge>
          </dd>
        </div>
      )}
      <Dato
        etichetta={t('clienti.dettaglio.riepilogo_da_incassare')}
        valore={
          <span className={`${numeroClass} ${daIncassare?.totale ? 'text-amber-700 dark:text-amber-400' : ''}`}>
            {daIncassare ? formatValuta(daIncassare.totale) : '…'}
          </span>
        }
        sotto={
          daIncassare &&
          (daIncassare.voci.length === 0
            ? t('clienti.dettaglio.tutto_saldato')
            : daIncassare.voci.length === 1
              ? daIncassare.voci[0]
              : t('clienti.dettaglio.voci', { count: daIncassare.voci.length }))
        }
      />
      <Dato
        etichetta={t('clienti.dettaglio.riepilogo_iscrizione')}
        valore={
          iscrizione === undefined ? (
            '…'
          ) : iscrizione ? (
            <Badge
              data-testid={iscrizione.stato === 'attiva' ? 'badge-iscrizione-attiva' : undefined}
              variant={variantIscrizione(iscrizione.stato)}
            >
              {t(`iscrizioni.stato.${iscrizione.stato}`)}
            </Badge>
          ) : (
            <Badge variant="warning">{t('iscrizioni.stato.assente')}</Badge>
          )
        }
        sotto={iscrizione && t('clienti.dettaglio.fino_al', { data: formatData(iscrizione.data_scadenza) })}
      />
      <Dato
        etichetta={t('clienti.dettaglio.sezione_certificato')}
        valore={<ClientBadge statoCert={certificato.stato} />}
        sotto={
          certificato.scadenza &&
          t(certificato.stato === 'scaduto' ? 'clienti.lista.il_data' : 'clienti.dettaglio.fino_al', {
            data: formatData(certificato.scadenza),
          })
        }
      />
      <Dato
        data-testid="riepilogo-abbonamenti"
        etichetta={t('clienti.dettaglio.riepilogo_abbonamenti')}
        valore={<span className={numeroClass}>{abbonamenti ? abbonamenti.length : '…'}</span>}
        sotto={
          abbonamenti &&
          (abbonamenti.length === 0 ? t('clienti.dettaglio.riepilogo_nessun_abbonamento') : abbonamenti.join(', '))
        }
      />
    </dl>
  )
}
