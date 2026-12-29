import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ClienteInScadenza } from '../../../../types/shared'
import Badge, { type BadgeVariant } from '../ui/Badge'
import Section from '../ui/Section'
import { formatNomeCliente } from '../../utils/dominio'
import { formatData } from '../../utils/formato'
import Chevron from './Chevron'

export type FiltroScadenze = 'tutte' | ClienteInScadenza['tipo']

interface ScadenzeWidgetProps {
  voci: ClienteInScadenza[]
  filtro: FiltroScadenze
  onFiltroChange: (filtro: FiltroScadenze) => void
  /** Giorni di preavviso più ampio, per dire nel caso vuoto quale finestra si sta guardando. */
  giorniFinestra: number
  onNavigateCliente: (clienteId: number) => void
}

const FILTRI: FiltroScadenze[] = ['tutte', 'certificato', 'iscrizione', 'abbonamento']
const MAX_PER_GRUPPO = 8

/**
 * Scadenze di certificati, iscrizioni e abbonamenti. Le voci arrivano già ordinate per urgenza
 * (prima le prossime, poi le già passate dalla più recente) e qui si dividono nei due gruppi.
 */
export default function ScadenzeWidget({
  voci,
  filtro,
  onFiltroChange,
  giorniFinestra,
  onNavigateCliente,
}: ScadenzeWidgetProps): React.JSX.Element {
  const { t } = useTranslation()

  const conteggi: Record<FiltroScadenze, number> = {
    tutte: voci.length,
    certificato: voci.filter((v) => v.tipo === 'certificato').length,
    iscrizione: voci.filter((v) => v.tipo === 'iscrizione').length,
    abbonamento: voci.filter((v) => v.tipo === 'abbonamento').length,
  }

  const filtrate = filtro === 'tutte' ? voci : voci.filter((v) => v.tipo === filtro)
  const prossime = filtrate.filter((v) => v.giorni_alla_scadenza >= 0)
  const passate = filtrate.filter((v) => v.giorni_alla_scadenza < 0)

  return (
    <Section title={t('dashboard.scadenze.titolo')} flush data-testid="widget-scadenze">
      <div
        className="flex flex-wrap gap-1 px-5 pt-4"
        role="group"
        aria-label={t('dashboard.scadenze.filtro_aria')}
      >
        {FILTRI.map((f) => {
          const attivo = filtro === f
          return (
            <button
              key={f}
              type="button"
              aria-pressed={attivo}
              data-testid={`filtro-scadenze-${f}`}
              onClick={() => onFiltroChange(f)}
              className={[
                'min-h-8 px-3 rounded-full text-sm font-medium border transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
                attivo
                  ? 'bg-gray-900 dark:bg-gray-100 border-gray-900 dark:border-gray-100 text-white dark:text-gray-900'
                  : 'bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800',
              ].join(' ')}
            >
              {t(`dashboard.scadenze.filtri.${f}`)}
              <span className="ml-1.5 tabular-nums opacity-80">{conteggi[f]}</span>
            </button>
          )
        })}
      </div>

      {filtrate.length === 0 ? (
        <p className="px-5 py-8 text-sm text-gray-600 dark:text-gray-300 text-center">
          {filtro === 'tutte'
            ? t('dashboard.scadenze.vuoto', { count: giorniFinestra })
            : t('dashboard.scadenze.vuoto_filtro')}
        </p>
      ) : (
        <div className="pb-2">
          {prossime.length > 0 && (
            <GruppoScadenze
              titolo={t('dashboard.scadenze.prossime')}
              voci={prossime}
              onNavigateCliente={onNavigateCliente}
            />
          )}
          {passate.length > 0 && (
            <GruppoScadenze
              titolo={t('dashboard.scadenze.passate')}
              voci={passate}
              onNavigateCliente={onNavigateCliente}
            />
          )}
        </div>
      )}
    </Section>
  )
}

interface GruppoProps {
  titolo: string
  voci: ClienteInScadenza[]
  onNavigateCliente: (clienteId: number) => void
}

function GruppoScadenze({ titolo, voci, onNavigateCliente }: GruppoProps): React.JSX.Element {
  const { t } = useTranslation()
  const [espanso, setEspanso] = useState(false)
  const visibili = espanso ? voci : voci.slice(0, MAX_PER_GRUPPO)

  return (
    <div className="mt-4">
      <h4 className="px-5 pb-1 text-xs font-semibold text-gray-600 dark:text-gray-300">
        {titolo} <span className="tabular-nums font-normal">({voci.length})</span>
      </h4>
      <ul className="divide-y divide-gray-100 dark:divide-gray-800">
        {visibili.map((voce, idx) => (
          <li key={`${voce.tipo}-${voce.cliente_id}-${voce.data_scadenza}-${idx}`}>
            <RigaScadenza voce={voce} onNavigateCliente={onNavigateCliente} />
          </li>
        ))}
      </ul>
      {voci.length > MAX_PER_GRUPPO && (
        <div className="px-5 pt-2">
          <button
            type="button"
            aria-expanded={espanso}
            onClick={() => setEspanso((e) => !e)}
            className="min-h-8 text-sm font-medium text-primary-700 dark:text-primary-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded"
          >
            {espanso
              ? t('dashboard.scadenze.mostra_meno')
              : t('dashboard.scadenze.mostra_tutte', { count: voci.length })}
          </button>
        </div>
      )}
    </div>
  )
}

function RigaScadenza({
  voce,
  onNavigateCliente,
}: {
  voce: ClienteInScadenza
  onNavigateCliente: (clienteId: number) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const giorni = voce.giorni_alla_scadenza

  return (
    <button
      type="button"
      onClick={() => onNavigateCliente(voce.cliente_id)}
      className="group w-full flex items-center gap-3 px-5 py-2.5 text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
          {formatNomeCliente(voce)}
        </span>
        <span className="block text-xs text-gray-600 dark:text-gray-300 truncate">
          {t(`dashboard.scadenze.tipo.${voce.tipo}`)} · {nomeTipo(voce, t)}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <Badge variant={varianteGiorni(giorni)}>{etichettaGiorni(giorni, t)}</Badge>
        <span className="block mt-0.5 text-xs text-gray-600 dark:text-gray-300 tabular-nums">
          {formatData(voce.data_scadenza)}
        </span>
      </span>
      <Chevron />
    </button>
  )
}

type TFunzione = ReturnType<typeof useTranslation>['t']

/** Per i certificati il "nome" è il codice del tipo (agonistico / non_agonistico): va tradotto. */
function nomeTipo(voce: ClienteInScadenza, t: TFunzione): string {
  if (voce.tipo !== 'certificato') return voce.nome_tipo
  if (voce.nome_tipo === 'agonistico') return t('clienti.certificato.tipo_agonistico')
  if (voce.nome_tipo === 'non_agonistico') return t('clienti.certificato.tipo_non_agonistico')
  return voce.nome_tipo
}

function etichettaGiorni(giorni: number, t: TFunzione): string {
  if (giorni === 0) return t('dashboard.scadenze.oggi')
  if (giorni === 1) return t('dashboard.scadenze.domani')
  if (giorni === -1) return t('dashboard.scadenze.ieri')
  if (giorni > 0) return t('dashboard.scadenze.tra_giorni', { count: giorni })
  return t('dashboard.scadenze.giorni_fa', { count: -giorni })
}

function varianteGiorni(giorni: number): BadgeVariant {
  if (giorni < 0) return 'danger'
  if (giorni <= 7) return 'warning'
  return 'neutral'
}
