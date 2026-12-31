import React, { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import ConfirmDialog from '../ui/ConfirmDialog'
import GeneraChiaveDialog from './GeneraChiaveDialog'
import ImpostaPinDialog from './ImpostaPinDialog'
import type { StatoSblocco } from '../../../../types/shared'
import Button from '../ui/Button'
import { checkboxClass } from '../ui/form-classes'
import RigaImpostazione from '../settings/RigaImpostazione'

/** Impostazioni → Sicurezza: chiave di recupero e PIN di sblocco. */
export default function SicurezzaSezione(): React.JSX.Element | null {
  const { t } = useTranslation()
  const [stato, setStato] = useState<StatoSblocco | null>(null)
  const [mostraChiave, setMostraChiave] = useState(false)
  const [mostraPin, setMostraPin] = useState(false)
  const [mostraDisattiva, setMostraDisattiva] = useState(false)
  const [disattivaErrore, setDisattivaErrore] = useState<string | null>(null)
  const [disattivando, setDisattivando] = useState(false)
  const [pinVisibile, setPinVisibile] = useState(false)
  const [pinVisibileErrore, setPinVisibileErrore] = useState<string | null>(null)

  const carica = useCallback(async (): Promise<void> => {
    try {
      setStato(await window.api.sicurezza.stato())
    } catch {
      setStato(null)
    }
  }, [])

  useEffect(() => {
    void carica()
  }, [carica])

  useEffect(() => {
    let attivo = true
    window.api.settings
      .get()
      .then((st) => {
        if (attivo) setPinVisibile(st.pin_visibile)
      })
      .catch(() => {
        if (attivo) setPinVisibile(false)
      })
    return () => {
      attivo = false
    }
  }, [])

  async function togglePinVisibile(): Promise<void> {
    const precedente = pinVisibile
    setPinVisibileErrore(null)
    setPinVisibile(!precedente)
    try {
      await window.api.settings.set({ pin_visibile: !precedente })
    } catch {
      setPinVisibile(precedente)
      setPinVisibileErrore(t('sicurezza.errore_generico'))
    }
  }

  async function disattiva(): Promise<void> {
    setDisattivaErrore(null)
    setDisattivando(true)
    try {
      await window.api.sicurezza.disattivaPin()
      setMostraDisattiva(false)
      await carica()
    } catch {
      setDisattivaErrore(t('sicurezza.errore_generico'))
    } finally {
      setDisattivando(false)
    }
  }

  if (stato === null) return null

  return (
    <>
      <RigaImpostazione
        data-testid="sicurezza-chiave"
        titolo={t('sicurezza.chiave_titolo')}
        azioni={
          <Button data-testid="btn-genera-chiave" onClick={() => setMostraChiave(true)}>
            {stato.recuperoAttivo
              ? t('sicurezza.rigenera_pulsante')
              : t('sicurezza.genera_pulsante_sezione')}
          </Button>
        }
      >
        {stato.recuperoAttivo ? (
          <>
            <p>{t('sicurezza.chiave_stato_attiva')}</p>
            <p>{t('sicurezza.chiave_sezione_descrizione')}</p>
          </>
        ) : (
          <p>{t('sicurezza.chiave_stato_assente')}</p>
        )}
      </RigaImpostazione>

      <RigaImpostazione
        data-testid="sicurezza-pin"
        titolo={t('sicurezza.pin_titolo')}
        azioni={
          stato.pinDisponibile && (
            <>
              {stato.pinAttivo && (
                <Button
                  data-testid="btn-pin-disattiva"
                  onClick={() => {
                    setDisattivaErrore(null)
                    setMostraDisattiva(true)
                  }}
                >
                  {t('sicurezza.pin_disattiva')}
                </Button>
              )}
              <Button data-testid="btn-pin-imposta" onClick={() => setMostraPin(true)}>
                {stato.pinAttivo ? t('sicurezza.pin_cambia') : t('sicurezza.pin_attiva')}
              </Button>
            </>
          )
        }
      >
        {!stato.pinDisponibile
          ? t('sicurezza.pin_non_disponibile')
          : stato.pinAttivo
            ? t('sicurezza.pin_stato_attivo')
            : t('sicurezza.pin_stato_assente')}
      </RigaImpostazione>

      {stato.pinDisponibile && (
        <RigaImpostazione
          titoloId="pin-mostra-label"
          titolo={t('sicurezza.pin_mostra')}
          azioni={
            <label className="flex h-10 w-10 cursor-pointer items-center justify-center">
              <input
                type="checkbox"
                data-testid="pin-mostra-toggle"
                checked={pinVisibile}
                onChange={() => {
                  void togglePinVisibile()
                }}
                aria-labelledby="pin-mostra-label"
                className={`${checkboxClass} !h-5 !w-5`}
              />
            </label>
          }
        >
          <p>{t('sicurezza.pin_mostra_descrizione')}</p>
          {pinVisibileErrore !== null && (
            <p role="alert" className="text-red-700 dark:text-red-400">
              {pinVisibileErrore}
            </p>
          )}
        </RigaImpostazione>
      )}

      {/* Portale su body + stop del submit sintetico: nessuna <form> annidata in quella delle Impostazioni */}
      {createPortal(
        <div onSubmit={(e) => e.stopPropagation()}>
          <GeneraChiaveDialog
            isOpen={mostraChiave}
            variante={stato.recuperoAttivo ? 'rigenera' : 'genera'}
            onClose={() => setMostraChiave(false)}
            onGenerata={() => {
              void carica()
            }}
          />
          <ImpostaPinDialog
            isOpen={mostraPin}
            cambio={stato.pinAttivo}
            onClose={() => setMostraPin(false)}
            onImpostato={() => {
              setMostraPin(false)
              void carica()
            }}
          />
          <ConfirmDialog
            isOpen={mostraDisattiva}
            onClose={() => setMostraDisattiva(false)}
            onConfirm={() => {
              void disattiva()
            }}
            title={t('sicurezza.pin_disattiva_titolo')}
            message={t('sicurezza.pin_disattiva_messaggio')}
            confirmLabel={t('sicurezza.pin_disattiva')}
            isLoading={disattivando}
            errorMessage={disattivaErrore}
          />
        </div>,
        document.body
      )}
    </>
  )
}
