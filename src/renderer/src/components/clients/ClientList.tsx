import React from 'react'
import { useTranslation } from 'react-i18next'
import type { ClienteRow } from '../../../../types/shared'
import { useSettings } from '../../context/SettingsContext'
import Badge from '../ui/Badge'
import PallinoColore from '../ui/PallinoColore'
import Section from '../ui/Section'
import Button from '../ui/Button'
import Spinner from '../ui/Spinner'
import { tdCentroClass, tdClass, thCentroClass, theadClass, thClass } from '../ui/form-classes'
import ClientBadge, { getStatoCert } from './ClientBadge'
import { formatNomeCliente, isMinorenne } from '../../utils/dominio'
import { formatData } from '../../utils/formato'
import Icona from '../ui/Icona'

/** Perché l'elenco è vuoto: decide messaggio e azioni proposte. */
export type MotivoVuoto = 'nessun_cliente' | 'ricerca' | 'filtri'

interface ClientListProps {
  clienti: ClienteRow[]
  /** «n clienti» o «n clienti su m»: titolo della tabella (vuoto finché non si sa). */
  conteggio: string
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

function IscrizioneBadge({ stato, scadenza, giorniPreavviso }: IscrizioneBadgeProps): React.JSX.Element {
  const { t } = useTranslation()

  if (!stato) return <Badge variant="neutral">{t('clienti.lista.mai_iscritto')}</Badge>

  const data = scadenza ? formatData(scadenza) : null
  const inScadenza = stato === 'attiva' && getStatoCert(scadenza, giorniPreavviso) === 'in_scadenza'

  // Stato e data su due righe
  return (
    <>
      <Badge variant={inScadenza ? 'warning' : stato === 'attiva' ? 'success' : 'danger'}>
        {inScadenza ? t('clienti.lista.in_scadenza') : t(`iscrizioni.stato.${stato}`)}
      </Badge>
      {data && stato !== 'invalidata' && (
        <span className="mt-1 block text-gray-600 dark:text-gray-400 tabular-nums whitespace-nowrap">
          {stato === 'attiva' ? t('clienti.dettaglio.fino_al', { data }) : t('clienti.lista.il_data', { data })}
        </span>
      )}
    </>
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
}: Omit<ClientListProps, 'clienti' | 'conteggio' | 'isLoading' | 'isUpdating' | 'onSelectCliente'>): React.JSX.Element {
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
      <div className="mt-6 flex flex-wrap justify-center gap-2">{azioni}</div>
    </div>
  )
}

export default function ClientList(props: ClientListProps): React.JSX.Element {
  const { clienti, conteggio, isLoading, isUpdating, onSelectCliente } = props
  const { t } = useTranslation()
  const { expiryWarningDaysCertificates, expiryWarningDaysMemberships } = useSettings()

  // Intestazione fissa mentre si scorre; lo scostamento negativo annulla il rientro dell'area di lavoro
  const theadFisso = `${theadClass} sticky -top-8 max-[1199px]:-top-4 z-10`

  function contenuto(): React.ReactNode {
    if (isLoading) return <Spinner className="justify-center py-16" />
    if (clienti.length === 0) return <ElencoVuoto {...props} />
    return (
      <table
        data-testid="client-list-table"
        aria-busy={isUpdating}
        className={`w-full border-separate border-spacing-0 transition-opacity ${isUpdating ? 'opacity-60' : ''}`}
      >
        <caption className="sr-only">{t('common.tabella_clienti')}</caption>
        <thead className={theadFisso}>
          <tr>
            <th scope="col" className={`${thClass} whitespace-nowrap`}>{t('clienti.colonne.tessera')}</th>
            <th scope="col" className={thClass}>{t('clienti.colonne.nome')}</th>
            <th scope="col" className={thCentroClass}>{t('clienti.colonne.iscrizione')}</th>
            <th scope="col" className={thCentroClass}>{t('clienti.colonne.certificato')}</th>
            <th scope="col" className={`${thClass} w-[26%]`}>{t('clienti.colonne.abbonamenti')}</th>
            <th scope="col" className={thClass}>
              <span className="sr-only">{t('clienti.colonne.azioni')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {clienti.map((cliente) => {
            const nome = formatNomeCliente(cliente)
            const statoCert = getStatoCert(cliente.cert_scadenza, expiryWarningDaysCertificates)
            const abbonamenti = cliente.abbonamenti_attivi ?? []
            return (
              <tr
                key={cliente.id}
                onClick={() => onSelectCliente(cliente)}
                className="group cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
              >
                <td className={`${tdClass} !text-gray-600 dark:!text-gray-400 tabular-nums`}>
                  {cliente.numero_tessera ?? '—'}
                </td>
                <td className={`${tdClass} [overflow-wrap:anywhere]`}>
                  <div className="flex flex-wrap items-center gap-x-2">
                    {/* L'unico elemento attivabile da tastiera della riga: il clic sulla riga lo replica */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onSelectCliente(cliente)
                      }}
                      aria-label={t('clienti.lista.apri_scheda', { nome })}
                      className="min-w-0 text-left text-base font-semibold rounded-sm group-hover:text-primary-700 dark:group-hover:text-primary-300 group-hover:underline underline-offset-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                    >
                      {nome}
                    </button>
                    {isMinorenne(cliente.data_nascita) && <Badge variant="info">{t('clienti.lista.minore')}</Badge>}
                  </div>
                  {/* Seconda riga per distinguere gli omonimi */}
                  <p className="text-gray-600 dark:text-gray-400 tabular-nums whitespace-nowrap">{cliente.codice_fiscale}</p>
                </td>
                <td className={tdCentroClass}>
                  <IscrizioneBadge
                    stato={cliente.iscrizione_stato ?? null}
                    scadenza={cliente.iscrizione_scadenza ?? null}
                    giorniPreavviso={expiryWarningDaysMemberships}
                  />
                </td>
                <td className={tdCentroClass}>
                  <ClientBadge statoCert={statoCert} />
                </td>
                <td className={tdClass}>
                  {abbonamenti.length > 0 ? (
                    <ul className="space-y-1">
                      {abbonamenti.map((a, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <PallinoColore colore={a.colore} />
                          <span className="min-w-0 [overflow-wrap:anywhere]">{a.nome}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-gray-600 dark:text-gray-400">{t('clienti.lista.nessun_abbonamento')}</span>
                  )}
                </td>
                <td className={`${tdClass} whitespace-nowrap`} aria-hidden="true">
                  <span className="inline-flex items-center gap-1 font-medium group-hover:text-primary-700 dark:group-hover:text-primary-300">
                    {t('clienti.lista.apri')}
                    <Icona nome="chevron-right" misura={16} className="text-gray-500 dark:text-gray-400" />
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    )
  }

  return (
    <Section
      // Conteggio annunciato ai lettori di schermo quando cambia
      title={
        <span aria-live="polite" data-testid="clienti-conteggio">
          {conteggio}
        </span>
      }
      titoloGrande
      flush
      // overflow-clip mantiene gli angoli senza creare un contenitore che fermerebbe sticky
      className="!overflow-clip"
      actions={isUpdating ? <Spinner label={t('clienti.aggiornamento')} className="text-sm" /> : undefined}
    >
      {contenuto()}
    </Section>
  )
}
