import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { NumerazioneAnno } from '../../../../types/shared'
import Button from '../ui/Button'
import NumerazioneDialog from './NumerazioneDialog'
import { prossimaRicevuta } from './numerazione'

/** Impostazioni → Ricevute: a che numero è arrivato l'anno in corso, e la finestra per cambiarlo. */
export default function NumerazioneRicevute(): React.JSX.Element {
  const { t } = useTranslation()
  const [voci, setVoci] = useState<NumerazioneAnno[] | null>(null)
  const [errore, setErrore] = useState(false)
  const [aperta, setAperta] = useState<NumerazioneAnno[] | null>(null)

  // La pagina si ricrea a ogni visita: i numeri sono sempre quelli del momento
  useEffect(() => {
    let attivo = true
    window.api.ricevute
      .numerazione()
      .then((v) => {
        if (attivo) setVoci(v)
      })
      .catch(() => {
        if (attivo) setErrore(true)
      })
    return () => {
      attivo = false
    }
  }, [])

  // L'app può restare aperta a cavallo di Capodanno: tornando alla finestra si ricontrolla
  const [anno, setAnno] = useState(() => new Date().getFullYear())
  useEffect(() => {
    const ricontrolla = (): void => setAnno(new Date().getFullYear())
    window.addEventListener('focus', ricontrolla)
    document.addEventListener('visibilitychange', ricontrolla)
    return () => {
      window.removeEventListener('focus', ricontrolla)
      document.removeEventListener('visibilitychange', ricontrolla)
    }
  }, [])

  /** Rilegge prima di aprire: intanto può essere arrivata una ricevuta. */
  async function apri(): Promise<void> {
    setErrore(false)
    try {
      const lette = await window.api.ricevute.numerazione()
      setVoci(lette)
      setAnno(new Date().getFullYear())
      setAperta(lette)
    } catch {
      setErrore(true)
    }
  }

  const ultimo = voci?.find((v) => v.anno === anno)?.ultimo_numero ?? 0
  const futuri = (voci ?? []).filter((v) => v.anno > anno).sort((a, b) => a.anno - b.anno)
  const testoClass = 'text-sm text-gray-600 dark:text-gray-400'

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="numerazione-ricevute">
      <div className="min-w-60 flex-1">
        {voci !== null && (
          <>
            <p className={testoClass}>{t('numerazione.ultimo_raggiunto', { anno })}</p>
            <p
              className="text-3xl max-[1199px]:text-2xl font-semibold tracking-tight tabular-nums text-gray-900 dark:text-gray-100"
              data-testid="numerazione-ultimo"
            >
              {ultimo}
            </p>
            <p className={testoClass}>
              {t('numerazione.prossima', { numero: prossimaRicevuta(anno, ultimo) })}
            </p>
            {futuri.length > 0 && (
              <p className={testoClass}>
                {t('numerazione.gia_impostato', {
                  elenco: futuri
                    .map((v) =>
                      t('numerazione.partira', {
                        anno: v.anno,
                        numero: prossimaRicevuta(v.anno, v.ultimo_numero)
                      })
                    )
                    .join(', ')
                })}
              </p>
            )}
          </>
        )}
        {errore && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {t('common.error_generic')}
          </p>
        )}
      </div>
      <Button
        data-testid="btn-numerazione-modifica"
        aria-label={t('numerazione.modifica_descrizione')}
        onClick={() => {
          void apri()
        }}
      >
        {t('numerazione.modifica')}
      </Button>
      {aperta !== null && (
        <NumerazioneDialog
          voci={aperta}
          annoCorrente={anno}
          onClose={() => setAperta(null)}
          onSalvato={(nuove) => {
            setVoci(nuove)
            setAperta(null)
          }}
        />
      )}
    </div>
  )
}
