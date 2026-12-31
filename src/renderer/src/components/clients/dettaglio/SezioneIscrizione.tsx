import React from 'react'
import { useTranslation } from 'react-i18next'
import type { IscrizioneClienteRow } from '../../../../../types/shared'
import Badge from '../../ui/Badge'
import Button from '../../ui/Button'
import MenuAzioni, { type VoceMenu } from '../../ui/MenuAzioni'
import Section from '../../ui/Section'
import Spinner from '../../ui/Spinner'
import { CampiDate, PagamentoBadge, RigaVoce, Storico, variantIscrizione, type Date2 } from './comuni'

interface SezioneIscrizioneProps {
  isLoading: boolean
  attiva: IscrizioneClienteRow | null
  /** Le iscrizioni diverse da quella in corso. */
  storico: IscrizioneClienteRow[]
  nomeTipo: (id: number) => string
  anonimizzato: boolean
  /** Assegna (senza iscrizione) o rinnova. */
  onAssegna: () => void
  voci: (iscrizione: IscrizioneClienteRow) => VoceMenu[]
  /** Date in modifica; null se chiusa. */
  date: Date2 | null
  salvataggioDate: boolean
  onDate: (date: Date2 | null) => void
  onSalvaDate: () => void
}

export default function SezioneIscrizione({
  isLoading,
  attiva,
  storico,
  nomeTipo,
  anonimizzato,
  onAssegna,
  voci,
  date,
  salvataggioDate,
  onDate,
  onSalvaDate,
}: SezioneIscrizioneProps): React.JSX.Element {
  const { t } = useTranslation()

  return (
    <Section
      title={t('clienti.dettaglio.sezione_iscrizione')}
      titoloGrande
      flush
      data-testid="tab-iscrizioni"
      actions={
        !isLoading &&
        attiva &&
        !anonimizzato && (
          <Button onClick={onAssegna} data-testid="btn-nuova-iscrizione">
            {t('clienti.dettaglio.rinnova')}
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
          {attiva ? (
            <div className="px-6 py-2 space-y-4">
              <RigaVoce
                nome={nomeTipo(attiva.tipo_iscrizione_id)}
                dal={attiva.data_inizio}
                al={attiva.data_scadenza}
                prezzo={attiva.prezzo}
              >
                {attiva.stato !== 'attiva' && (
                  <Badge variant={variantIscrizione(attiva.stato)}>{t(`iscrizioni.stato.${attiva.stato}`)}</Badge>
                )}
                <PagamentoBadge stato={attiva.stato_pagamento} />
                {!anonimizzato && (
                  <MenuAzioni
                    etichetta={t('common.azioni_per', { nome: nomeTipo(attiva.tipo_iscrizione_id) })}
                    data-testid="btn-azioni-iscrizione"
                    voci={voci(attiva)}
                  />
                )}
              </RigaVoce>
              {date && (
                <div className="pb-2">
                  <CampiDate
                    id="iscr"
                    etichettaInizio={t('iscrizioni.form.data_inizio')}
                    etichettaScadenza={t('iscrizioni.form.data_scadenza')}
                    valore={date}
                    onChange={onDate}
                    salvataggio={salvataggioDate}
                    onAnnulla={() => onDate(null)}
                    onSalva={onSalvaDate}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="px-6 py-8 text-center">
              <p className="text-base font-semibold text-gray-900 dark:text-gray-100">{t('iscrizioni.nessuna')}</p>
              {!anonimizzato && (
                <>
                  <p className="mt-1 mb-4 text-sm text-gray-600 dark:text-gray-400">
                    {t('clienti.dettaglio.serve_iscrizione')}
                  </p>
                  <Button variant="primary" onClick={onAssegna} data-testid="btn-nuova-iscrizione">
                    {t('iscrizioni.assegna')}
                  </Button>
                </>
              )}
            </div>
          )}

          {/* Storico (anche senza iscrizione attiva) */}
          <Storico conteggio={storico.length}>
            {storico.map((iscr) => (
              <li key={iscr.id} className="px-6 py-2">
                <RigaVoce
                  storica
                  nome={nomeTipo(iscr.tipo_iscrizione_id)}
                  dal={iscr.data_inizio}
                  al={iscr.data_scadenza}
                  prezzo={iscr.prezzo}
                >
                  <Badge variant={variantIscrizione(iscr.stato)}>{t(`iscrizioni.stato.${iscr.stato}`)}</Badge>
                </RigaVoce>
              </li>
            ))}
          </Storico>
        </>
      )}
    </Section>
  )
}
