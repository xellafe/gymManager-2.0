import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ClienteInScadenza } from '../../../../types/shared'
import Badge, { type BadgeVariant } from '../ui/Badge'
import Section from '../ui/Section'
import { formatNomeCliente } from '../../utils/dominio'
import { formatData } from '../../utils/formato'
import Chevron from './Chevron'
import { linkClass, theadClass } from '../ui/form-classes'
import NomeTagliato from './NomeTagliato'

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
/** Righe visibili finché non si preme «Mostra tutte»: in tutto, e quante spettano alle già passate. */
const RIGHE_VISIBILI = 4
const PASSATE_VISIBILI = 1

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
  const [espanso, setEspanso] = useState(false)
  // Il filtro cambia anche da «Da gestire»: ogni nuovo elenco riparte chiuso
  useEffect(() => setEspanso(false), [filtro])

  const conteggi: Record<FiltroScadenze, number> = {
    tutte: voci.length,
    certificato: voci.filter((v) => v.tipo === 'certificato').length,
    iscrizione: voci.filter((v) => v.tipo === 'iscrizione').length,
    abbonamento: voci.filter((v) => v.tipo === 'abbonamento').length,
  }

  const filtrate = filtro === 'tutte' ? voci : voci.filter((v) => v.tipo === filtro)
  const prossime = filtrate.filter((v) => v.giorni_alla_scadenza >= 0)
  const passate = filtrate.filter((v) => v.giorni_alla_scadenza < 0)

  // Una già passata e tre prossime; se un gruppo è corto, l'altro occupa i posti liberi
  const passateVisibili = espanso
    ? passate
    : passate.slice(0, Math.max(PASSATE_VISIBILI, RIGHE_VISIBILI - prossime.length))
  const prossimeVisibili = espanso ? prossime : prossime.slice(0, RIGHE_VISIBILI - passateVisibili.length)

  const filtri = (
    <div className="-my-4 flex gap-6 " role="group" aria-label={t('dashboard.scadenze.filtro_aria')}>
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
              'h-[4.5rem] border-y-2 border-t-transparent text-sm font-medium whitespace-nowrap transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500',
              attivo
                ? 'border-b-primary-700 dark:border-b-primary-400 text-primary-700 dark:text-primary-300'
                : 'border-b-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100',
            ].join(' ')}
          >
            {t(`dashboard.scadenze.filtri.${f}`)} <span className="font-normal tabular-nums">{conteggi[f]}</span>
          </button>
        )
      })}
    </div>
  )

  return (
    <Section title={t('dashboard.scadenze.titolo')} titoloGrande flush actions={filtri} data-testid="widget-scadenze">
      {filtrate.length === 0 ? (
        <p className="px-6 py-8 text-sm text-gray-600 dark:text-gray-400 text-center">
          {filtro === 'tutte'
            ? t('dashboard.scadenze.vuoto', { count: giorniFinestra })
            : t('dashboard.scadenze.vuoto_filtro')}
        </p>
      ) : (
        <>
          {passate.length > 0 && (
            <GruppoScadenze
              titolo={t('dashboard.scadenze.passate')}
              totale={passate.length}
              voci={passateVisibili}
              onNavigateCliente={onNavigateCliente}
            />
          )}
          {prossime.length > 0 && (
            <GruppoScadenze
              titolo={t('dashboard.scadenze.prossime')}
              totale={prossime.length}
              voci={prossimeVisibili}
              onNavigateCliente={onNavigateCliente}
            />
          )}
          {filtrate.length > RIGHE_VISIBILI && (
            <div className="border-t border-gray-100 dark:border-gray-800 px-6 py-1">
              <button
                type="button"
                aria-expanded={espanso}
                onClick={() => setEspanso((e) => !e)}
                className={`${linkClass} min-h-10 text-sm`}
              >
                {espanso
                  ? t('dashboard.scadenze.mostra_meno')
                  : t('dashboard.scadenze.mostra_tutte', { count: filtrate.length })}
              </button>
            </div>
          )}
        </>
      )}
    </Section>
  )
}

interface GruppoProps {
  titolo: string
  /** Quante sono in tutto, anche se ne vengono mostrate meno. */
  totale: number
  voci: ClienteInScadenza[]
  onNavigateCliente: (clienteId: number) => void
}

function GruppoScadenze({ titolo, totale, voci, onNavigateCliente }: GruppoProps): React.JSX.Element {
  return (
    <div className="border-t border-gray-100 dark:border-gray-800 first:border-t-0">
      <h4 className={`${theadClass} flex min-h-8 items-center px-6 text-sm font-medium text-gray-600 dark:text-gray-400`}>
        {titolo} ({totale})
      </h4>
      <ul className="divide-y divide-gray-100 dark:divide-gray-800 border-t border-gray-100 dark:border-gray-800">
        {voci.map((voce, idx) => (
          <li key={`${voce.tipo}-${voce.cliente_id}-${voce.data_scadenza}-${idx}`}>
            <RigaScadenza voce={voce} onNavigateCliente={onNavigateCliente} />
          </li>
        ))}
      </ul>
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
      className="group w-full min-h-16 flex items-center gap-4 px-6 py-2 text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500"
    >
      <span className="min-w-0 flex-1">
        <NomeTagliato
          testo={formatNomeCliente(voce)}
          className="text-base font-semibold text-gray-900 dark:text-gray-100"
        />
        <NomeTagliato
          testo={`${t(`dashboard.scadenze.tipo.${voce.tipo}`)} · ${nomeTipo(voce, t)}`}
          className="text-sm text-gray-600 dark:text-gray-400"
        />
      </span>
      <span className="shrink-0 text-sm text-gray-600 dark:text-gray-400 tabular-nums">
        {formatData(voce.data_scadenza)}
      </span>
      <Badge variant={varianteGiorni(giorni)} className="shrink-0">
        {etichettaGiorni(giorni, t)}
      </Badge>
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
