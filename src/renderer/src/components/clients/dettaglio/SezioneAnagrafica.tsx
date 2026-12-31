import React from 'react'
import { useTranslation } from 'react-i18next'
import type { ClienteRow } from '../../../../../types/shared'
import {
  calcolaEta,
  formatIndirizzo,
  formatNomeCliente,
  indirizzoIntestatarioCompleto,
  isMinorenne,
} from '../../../utils/dominio'
import { formatData } from '../../../utils/formato'
import Badge from '../../ui/Badge'
import Button from '../../ui/Button'
import Icona from '../../ui/Icona'
import Section from '../../ui/Section'

/** Colonna di destra, sotto il certificato: anagrafica, tutore e tutelati. */

interface SezioneAnagraficaProps {
  cliente: ClienteRow
  tutelati: ClienteRow[]
  onOpenCliente: (id: number) => void
  onCollegaTutore: () => void
}

function InfoRow({ label, value, children }: { label: string; value?: string | null; children?: React.ReactNode }): React.JSX.Element {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-gray-600 dark:text-gray-400">{label}</dt>
      <dd className="text-sm text-gray-900 dark:text-gray-100 [overflow-wrap:anywhere]">{children ?? (value || '—')}</dd>
    </div>
  )
}

/** Riga che apre la scheda di un altro cliente. */
function RigaCliente({ nome, sotto, onClick, 'data-testid': dataTestId }: { nome: string; sotto: string | null; onClick: () => void; 'data-testid': string }): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={dataTestId}
      className="group w-full flex items-center gap-4 min-h-16 px-6 py-2 text-left hover:bg-gray-50 dark:hover:bg-gray-800/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500"
    >
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold text-gray-900 dark:text-gray-100 [overflow-wrap:anywhere]">{nome}</span>
        <span className="block text-sm tabular-nums text-gray-600 dark:text-gray-400 truncate">{sotto}</span>
      </span>
      <Icona nome="chevron-right" misura={16} className="text-gray-600 dark:text-gray-400" />
    </button>
  )
}

function Avviso({ children, className = '' }: { children: React.ReactNode; className?: string }): React.JSX.Element {
  return (
    <span className={`flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400 ${className}`}>
      <Icona nome="alert-triangle" misura={16} className="mt-0.5" />
      {children}
    </span>
  )
}

export default function SezioneAnagrafica({
  cliente,
  tutelati,
  onOpenCliente,
  onCollegaTutore,
}: SezioneAnagraficaProps): React.JSX.Element {
  const { t } = useTranslation()

  const minorenne = isMinorenne(cliente.data_nascita)
  const anonimizzato = cliente.stato === 'anonimizzato'
  const mascherato = (valore: string | null): string | null => (anonimizzato ? '***' : valore)
  const eta = calcolaEta(cliente.data_nascita)
  const haTutore = cliente.tutore_id != null
  // Il minore con tutore riceve ricevute intestate al tutore: conta l'indirizzo del tutore.
  const indirizzoMancante = !anonimizzato && !indirizzoIntestatarioCompleto(cliente)
  const anni = (n: number | null): string | null => (n === null ? null : t('clienti.dettaglio.eta', { count: n }))

  return (
    <>
      <Section
        title={t('clienti.dettaglio.sezione_anagrafica')}
        actions={
          <>
            {minorenne && !anonimizzato && <Badge variant="info">{t('clienti.dettaglio.minorenne')}</Badge>}
            {anonimizzato && <Badge variant="neutral">{t('clienti.dettaglio.stato_anonimizzato')}</Badge>}
          </>
        }
      >
        <dl className="grid grid-cols-2 min-[1200px]:grid-cols-1 gap-x-6 gap-y-4">
          <InfoRow label={t('clienti.form.cf')} value={mascherato(cliente.codice_fiscale)} />
          <InfoRow label={t('clienti.dettaglio.numero_tessera')} value={cliente.numero_tessera} />
          <InfoRow label={t('clienti.form.data_nascita')}>
            {cliente.data_nascita ? `${formatData(cliente.data_nascita)}${eta !== null ? ` · ${anni(eta)}` : ''}` : '—'}
          </InfoRow>
          <InfoRow
            label={t('clienti.form.sesso')}
            value={
              cliente.sesso === 'M'
                ? t('clienti.form.sesso_m')
                : cliente.sesso === 'F'
                  ? t('clienti.form.sesso_f')
                  : null
            }
          />
          <InfoRow label={t('clienti.form.telefono')} value={mascherato(cliente.telefono)} />
          <InfoRow label={t('clienti.form.email')} value={mascherato(cliente.email)} />
          <InfoRow label={t('clienti.dettaglio.indirizzo')}>
            {mascherato(formatIndirizzo(cliente)) ?? '—'}
            {indirizzoMancante && !(minorenne && haTutore) && (
              <Avviso className="mt-1">{t('clienti.dettaglio.indirizzo_per_ricevute')}</Avviso>
            )}
          </InfoRow>
          {cliente.note && <InfoRow label={t('clienti.form.note')} value={cliente.note} />}
        </dl>
        <p className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 text-sm text-gray-600 dark:text-gray-400">
          {t('clienti.dettaglio.cliente_dal', { data: formatData(cliente.data_inserimento) })}
        </p>
      </Section>

      {/* Tutore legale: per i minori (collegato o da collegare) */}
      {!anonimizzato && (minorenne || haTutore) && (
        <Section title={t('clienti.dettaglio.sezione_tutore')} flush={haTutore} data-testid="sezione-tutore">
          {cliente.tutore_id != null ? (
            <>
              <RigaCliente
                nome={formatNomeCliente({ nome: cliente.tutore_nome ?? '', cognome: cliente.tutore_cognome ?? '' })}
                sotto={cliente.tutore_cf ?? null}
                onClick={() => onOpenCliente(cliente.tutore_id as number)}
                data-testid="link-tutore"
              />
              {minorenne && indirizzoMancante && (
                <Avviso className="px-6 pb-4">{t('clienti.dettaglio.indirizzo_tutore_per_ricevute')}</Avviso>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-300">
                <Icona nome="alert-triangle" />
                <div>
                  <p className="font-medium">{t('clienti.form.tutore_nessuno')}</p>
                  <p className="mt-1">{t('ricevute.form.blocco_tutore_mancante')}</p>
                </div>
              </div>
              <Button onClick={onCollegaTutore} data-testid="btn-collega-tutore">
                {t('clienti.dettaglio.collega_tutore')}
              </Button>
            </div>
          )}
        </Section>
      )}

      {/* Clienti di cui questo è tutore legale */}
      {tutelati.length > 0 && (
        <Section title={t('clienti.dettaglio.sezione_tutelati')} flush data-testid="sezione-tutelati">
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {tutelati.map((tutelato) => (
              <li key={tutelato.id}>
                <RigaCliente
                  nome={formatNomeCliente(tutelato)}
                  sotto={anni(calcolaEta(tutelato.data_nascita)) ?? tutelato.codice_fiscale}
                  onClick={() => onOpenCliente(tutelato.id)}
                  data-testid={`tutelato-${tutelato.id}`}
                />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  )
}
