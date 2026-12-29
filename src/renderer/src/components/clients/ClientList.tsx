import React from 'react'
import { useTranslation } from 'react-i18next'
import type { ClienteRow } from '../../../../types/shared'
import { useSettings } from '../../context/SettingsContext'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import Spinner from '../ui/Spinner'
import { thClass } from '../ui/form-classes'
import ClientBadge, { getStatoCert } from './ClientBadge'
import { formatNomeCliente, isMinorenne } from '../../utils/dominio'
import { formatData } from '../../utils/formato'

/** Perché l'elenco è vuoto: decide messaggio e azioni proposte. */
export type MotivoVuoto = 'nessun_cliente' | 'ricerca' | 'filtri'

interface ClientListProps {
  clienti: ClienteRow[]
  /** Primo caricamento: nessuna riga da mostrare ancora. */
  isLoading: boolean
  /** Ricarico in corso con righe già visibili. */
  isUpdating: boolean
  motivoVuoto: MotivoVuoto
  /** Testo cercato, per il messaggio e per creare il cliente da lì. */
  ricerca: string
  onSelectCliente: (cliente: ClienteRow) => void
  onNuovoCliente: () => void
  onCreaDaRicerca: () => void
  onImporta: () => void
  onAzzeraRicerca: () => void
  onAzzeraFiltri: () => void
}

interface IscrizioneBadgeProps {
  stato: 'attiva' | 'scaduta' | 'invalidata' | null
  scadenza: string | null
  giorniPreavviso: number
}

const badgeGrande = 'text-sm'

function IscrizioneBadge({ stato, scadenza, giorniPreavviso }: IscrizioneBadgeProps): React.JSX.Element {
  const { t } = useTranslation()

  if (!stato) {
    return <Badge variant="neutral" className={badgeGrande}>{t('clienti.lista.mai_iscritto')}</Badge>
  }

  const data = scadenza ? formatData(scadenza) : null

  if (stato === 'attiva') {
    const inScadenza = getStatoCert(scadenza, giorniPreavviso) === 'in_scadenza'
    return (
      <span className="inline-flex items-center gap-2 whitespace-nowrap">
        {inScadenza ? (
          <Badge variant="warning" className={badgeGrande}>{t('clienti.lista.in_scadenza')}</Badge>
        ) : (
          <Badge variant="success" className={badgeGrande}>{t('iscrizioni.stato.attiva')}</Badge>
        )}
        {data && (
          <span className="text-sm text-gray-600 dark:text-gray-400 tabular-nums">
            {t('iscrizioni.scadenza_breve', { data })}
          </span>
        )}
      </span>
    )
  }

  if (stato === 'scaduta') {
    return (
      <Badge variant="warning" className={`${badgeGrande} tabular-nums`}>
        {data ? t('clienti.lista.scaduta_il', { data }) : t('iscrizioni.stato.scaduta')}
      </Badge>
    )
  }

  return <Badge variant="danger" className={badgeGrande}>{t('iscrizioni.stato.invalidata')}</Badge>
}

function ChevronRightIcon(): React.JSX.Element {
  return (
    <svg
      className="w-4 h-4"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={2}
      stroke="currentColor"
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
    </svg>
  )
}

function ElencoVuoto({
  motivoVuoto,
  ricerca,
  onNuovoCliente,
  onCreaDaRicerca,
  onImporta,
  onAzzeraRicerca,
  onAzzeraFiltri,
}: Omit<ClientListProps, 'clienti' | 'isLoading' | 'isUpdating' | 'onSelectCliente'>): React.JSX.Element {
  const { t } = useTranslation()
  const testo = ricerca.trim()

  const [titolo, descrizione, azioni] =
    motivoVuoto === 'nessun_cliente'
      ? [
          t('clienti.vuoto.titolo'),
          t('clienti.vuoto.desc'),
          <>
            <Button variant="primary" onClick={onNuovoCliente}>{t('clienti.nuovo')}</Button>
            <Button variant="secondary" data-testid="btn-importa-csv-vuoto" onClick={onImporta}>
              {t('clienti.vuoto.importa')}
            </Button>
          </>,
        ]
      : motivoVuoto === 'ricerca'
        ? [
            t('clienti.nessun_risultato_ricerca', { testo }),
            t('clienti.nessun_risultato_ricerca_desc'),
            <>
              <Button variant="primary" data-testid="btn-crea-da-ricerca" onClick={onCreaDaRicerca}>
                {t('clienti.crea_da_ricerca', { testo })}
              </Button>
              <Button variant="secondary" onClick={onAzzeraRicerca}>{t('clienti.azzera_ricerca')}</Button>
            </>,
          ]
        : [
            t('clienti.nessun_risultato_filtro'),
            t('clienti.nessun_risultato_filtro_desc'),
            <Button key="azzera" variant="secondary" onClick={onAzzeraFiltri}>
              {t('clienti.filtri.azzera')}
            </Button>,
          ]

  return (
    <div className="px-6 py-14 text-center" data-testid="clienti-vuoto">
      <p className="text-base font-semibold text-gray-900 dark:text-gray-100">{titolo}</p>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{descrizione}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">{azioni}</div>
    </div>
  )
}

export default function ClientList(props: ClientListProps): React.JSX.Element {
  const { clienti, isLoading, isUpdating, onSelectCliente } = props
  const { t } = useTranslation()
  const { expiryWarningDaysCertificates, expiryWarningDaysMemberships } = useSettings()

  if (isLoading) {
    return (
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 py-14">
        <Spinner className="justify-center" />
      </div>
    )
  }

  if (clienti.length === 0) {
    return (
      <div className="rounded-xl border border-gray-200 dark:border-gray-700">
        <ElencoVuoto {...props} />
      </div>
    )
  }

  // Intestazione fissa in cima mentre si scorre: overflow-clip mantiene gli angoli arrotondati
  // senza creare un contenitore di scorrimento (che renderebbe inefficace sticky).
  const thSticky = `${thClass} sticky top-0 z-10 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 text-sm`

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-clip">
      <table
        data-testid="client-list-table"
        aria-busy={isUpdating}
        className={[
          'w-full text-base transition-opacity',
          isUpdating ? 'opacity-60' : '',
        ].join(' ')}
      >
        <thead>
          <tr>
            <th scope="col" className={`${thSticky} whitespace-nowrap`}>
              {t('clienti.colonne.tessera')}
            </th>
            <th scope="col" className={thSticky}>
              {t('clienti.colonne.nome')}
            </th>
            <th scope="col" className={`${thSticky} whitespace-nowrap`}>
              {t('clienti.colonne.iscrizione')}
            </th>
            <th scope="col" className={`${thSticky} whitespace-nowrap`}>
              {t('clienti.colonne.certificato')}
            </th>
            <th scope="col" className={thSticky}>
              {t('clienti.colonne.abbonamenti')}
            </th>
            <th scope="col" className={thSticky}>
              <span className="sr-only">{t('clienti.colonne.azioni')}</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {clienti.map((cliente) => {
            const nome = formatNomeCliente(cliente)
            const statoCert = getStatoCert(cliente.cert_scadenza, expiryWarningDaysCertificates)
            return (
              <tr
                key={cliente.id}
                onClick={() => onSelectCliente(cliente)}
                className="group cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
              >
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400 tabular-nums whitespace-nowrap">
                  {cliente.numero_tessera ?? '—'}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    {/* L'unico elemento attivabile da tastiera della riga: il clic sulla riga lo replica */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onSelectCliente(cliente)
                      }}
                      aria-label={t('clienti.lista.apri_scheda', { nome })}
                      className="text-left font-semibold text-gray-900 dark:text-gray-100 rounded-sm group-hover:text-primary-700 dark:group-hover:text-primary-300 group-hover:underline underline-offset-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                    >
                      {nome}
                    </button>
                    {isMinorenne(cliente.data_nascita) && (
                      <Badge variant="info" className={badgeGrande}>{t('clienti.lista.minore')}</Badge>
                    )}
                  </div>
                  {/* Seconda riga per distinguere gli omonimi */}
                  <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-400 tabular-nums">
                    {t('clienti.lista.cf', { cf: cliente.codice_fiscale })}
                  </p>
                </td>
                <td className="px-4 py-3">
                  <IscrizioneBadge
                    stato={cliente.iscrizione_stato ?? null}
                    scadenza={cliente.iscrizione_scadenza ?? null}
                    giorniPreavviso={expiryWarningDaysMemberships}
                  />
                </td>
                <td className="px-4 py-3">
                  <ClientBadge statoCert={statoCert} className={badgeGrande} />
                </td>
                <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
                  {cliente.abbonamenti_attivi_nomi ? (
                    <span className="line-clamp-2" title={cliente.abbonamenti_attivi_nomi}>
                      {cliente.abbonamenti_attivi_nomi}
                    </span>
                  ) : (
                    <span className="text-gray-500 dark:text-gray-400">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap" aria-hidden="true">
                  <span className="inline-flex items-center gap-1 text-sm font-medium text-gray-600 dark:text-gray-400 group-hover:text-primary-700 dark:group-hover:text-primary-300">
                    {t('clienti.lista.apri')}
                    <ChevronRightIcon />
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
