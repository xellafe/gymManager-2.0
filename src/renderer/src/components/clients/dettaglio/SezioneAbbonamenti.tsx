import React from 'react'
import { useTranslation } from 'react-i18next'
import type { AbbonamentoClienteRow, TipoAbbonamentoRow } from '../../../../../types/shared'
import { formatData } from '../../../utils/formato'
import Badge from '../../ui/Badge'
import Button from '../../ui/Button'
import Icona from '../../ui/Icona'
import MenuAzioni, { type VoceMenu } from '../../ui/MenuAzioni'
import PallinoColore from '../../ui/PallinoColore'
import Section from '../../ui/Section'
import Spinner from '../../ui/Spinner'
import { PagamentoBadge, RigaVoce, Storico, variantAbbonamento } from './comuni'

interface SezioneAbbonamentiProps {
  isLoading: boolean
  attivi: AbbonamentoClienteRow[]
  storico: AbbonamentoClienteRow[]
  tipo: (id: number) => TipoAbbonamentoRow | undefined
  nomeTipo: (id: number) => string
  /** Scadenza dell'iscrizione attiva: null se non c'è, undefined finché non caricata. */
  fineIscrizione: string | null | undefined
  anonimizzato: boolean
  onAssegna: () => void
  voci: (abbonamento: AbbonamentoClienteRow) => VoceMenu[]
}

const avvisoClass =
  'flex items-start gap-4 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 px-4 py-2 text-sm text-amber-800 dark:text-amber-300'

export default function SezioneAbbonamenti({
  isLoading,
  attivi,
  storico,
  tipo,
  nomeTipo,
  fineIscrizione,
  anonimizzato,
  onAssegna,
  voci,
}: SezioneAbbonamentiProps): React.JSX.Element {
  const { t } = useTranslation()
  const pallino = (id: number): React.JSX.Element => <PallinoColore colore={tipo(id)?.colore} />

  return (
    <Section
      title={t('clienti.dettaglio.sezione_abbonamenti')}
      titoloGrande
      flush
      data-testid="tab-abbonamenti"
      actions={
        !anonimizzato && (
          <Button
            data-testid="btn-nuovo-abbonamento"
            onClick={() => {
              if (fineIscrizione) onAssegna()
            }}
            aria-disabled={!fineIscrizione}
            aria-describedby={fineIscrizione === null ? 'errore-no-iscrizione-msg' : undefined}
            className={fineIscrizione ? '' : 'cursor-not-allowed !text-gray-500 dark:!text-gray-400'}
          >
            {t('abbonamenti.assegna')}
          </Button>
        )
      }
    >
      {isLoading ? (
        <div className="px-6 py-4">
          <Spinner />
        </div>
      ) : (
        <>
          {fineIscrizione === null && !anonimizzato && (
            <div className="px-6 pt-4">
              <div data-testid="errore-no-iscrizione" id="errore-no-iscrizione-msg" className={avvisoClass}>
                <Icona nome="alert-triangle" />
                {t('iscrizioni.assegna_prima')}
              </div>
            </div>
          )}

          {attivi.length === 0 ? (
            <p className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">{t('abbonamenti.nessuno')}</p>
          ) : (
            <ul data-testid="lista-abbonamenti" className="divide-y divide-gray-100 dark:divide-gray-800">
              {attivi.map((abb) => {
                const nome = nomeTipo(abb.tipo_abbonamento_id)
                return (
                  <li key={abb.id} className="px-6 py-2">
                    <RigaVoce
                      nome={nome}
                      prima={pallino(abb.tipo_abbonamento_id)}
                      dal={abb.data_inizio}
                      al={abb.data_scadenza}
                      prezzo={abb.prezzo}
                    >
                      <PagamentoBadge stato={abb.stato_pagamento} />
                      {!anonimizzato && (
                        <MenuAzioni
                          etichetta={t('common.azioni_per', { nome })}
                          data-testid="btn-azioni-abbonamento"
                          voci={voci(abb)}
                        />
                      )}
                    </RigaVoce>
                    {/* Segnalazione non bloccante (invariante 3) */}
                    {fineIscrizione && abb.data_scadenza > fineIscrizione && (
                      <div role="status" className={`${avvisoClass} my-2`}>
                        <Icona nome="alert-triangle" />
                        <p>
                          <strong className="font-semibold">{nome}</strong>{' '}
                          {/* A un cliente anonimizzato non si propone di rinnovare */}
                          {t(anonimizzato ? 'abbonamenti.oltre_iscrizione' : 'abbonamenti.avviso_oltre_iscrizione', {
                            scadenza: formatData(abb.data_scadenza),
                            fine: formatData(fineIscrizione),
                          })}
                        </p>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          {/* Scaduti e invalidati */}
          <Storico conteggio={storico.length}>
            {storico.map((abb) => (
              <li key={abb.id} className="px-6 py-2">
                <RigaVoce
                  storica
                  nome={nomeTipo(abb.tipo_abbonamento_id)}
                  prima={pallino(abb.tipo_abbonamento_id)}
                  dal={abb.data_inizio}
                  al={abb.data_scadenza}
                  prezzo={abb.prezzo}
                >
                  <Badge variant={variantAbbonamento(abb.stato)}>{t(`abbonamenti.stato.${abb.stato}`)}</Badge>
                </RigaVoce>
              </li>
            ))}
          </Storico>
        </>
      )}
    </Section>
  )
}
