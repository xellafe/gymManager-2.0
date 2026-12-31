import React, { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
import { alertErrorClass, piedeFinestraClass } from '../ui/form-classes'

type Scelta = 'remoto' | 'locale' | 'copia'

/**
 * Modale che si apre su evento `sync:conflict` e chiede all'utente
 * come risolvere il conflitto tra il DB locale e quello remoto.
 * Si chiude su `sync:reloaded` o a risoluzione riuscita.
 */
export default function SyncConflictDialog(): React.JSX.Element | null {
  const { t } = useTranslation()
  const messageId = useId()
  const [open, setOpen] = useState(false)
  const [isResolving, setIsResolving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    const unsubConflict = window.api.on('sync:conflict', () => {
      setOpen(true)
      setIsResolving(false)
      setErrorMsg(null)
    })
    const unsubReloaded = window.api.on('sync:reloaded', () => {
      setOpen(false)
      setIsResolving(false)
      setErrorMsg(null)
    })
    return () => {
      unsubConflict()
      unsubReloaded()
    }
  }, [])

  async function handleResolve(scelta: Scelta): Promise<void> {
    setIsResolving(true)
    setErrorMsg(null)
    try {
      await window.api.sync.resolve(scelta)
      // La chiusura avviene via sync:reloaded in caso di successo
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('SYNC_PASSWORD_MISMATCH')) {
        setErrorMsg(t('sync.errore_password_diversa'))
      } else {
        setErrorMsg(t('sync.sincronizza_errore'))
      }
      setIsResolving(false)
    }
  }

  function handleClose(): void {
    setOpen(false)
    setIsResolving(false)
    setErrorMsg(null)
  }

  if (!open) return null

  // La chiusura manuale è consentita SOLO dopo un errore di risoluzione,
  // non durante il flusso normale (il dialog deve essere risolto).
  const canClose = errorMsg !== null && !isResolving

  return (
    <Modal
      isOpen={open}
      onClose={() => { if (canClose) handleClose() }}
      title={t('sync.conflitto_titolo')}
      maxWidth="max-w-lg"
      describedById={messageId}
      senzaPulsanteChiudi
    >
      <div className="space-y-6">
        <p
          id={messageId}
          className="text-sm text-gray-600 dark:text-gray-300"
        >
          {t('sync.conflitto_msg')}
        </p>

        {errorMsg !== null && (
          <div role="alert" className={alertErrorClass}>
            {errorMsg}
          </div>
        )}

        {/* Senza «Chiudi» sotto, le scelte fanno da fondo: stessi 16 px */}
        <div className={`flex flex-col gap-2 ${canClose ? '' : '!-mb-2'}`}>
          <Button
            variant="secondary"
                        className="w-full justify-start"
            onClick={() => { void handleResolve('remoto') }}
            disabled={isResolving}
          >
            {t('sync.conflitto_ricarica')}
          </Button>
          <Button
            variant="secondary"
                        className="w-full justify-start"
            onClick={() => { void handleResolve('locale') }}
            disabled={isResolving}
          >
            {t('sync.conflitto_sovrascrivi')}
          </Button>
          <Button
            // Nessun «Annulla»: il focus parte dalla scelta che non perde dati
            data-autofocus
            variant="secondary"
                        className="w-full justify-start"
            onClick={() => { void handleResolve('copia') }}
            disabled={isResolving}
          >
            {t('sync.conflitto_copia')}
          </Button>
        </div>

        {isResolving && (
          <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
            {t('sync.sincronizzazione_in_corso')}
          </p>
        )}

        {canClose && (
          <div className={piedeFinestraClass}>
            <Button variant="secondary" onClick={handleClose}>
              {t('common.close')}
            </Button>
          </div>
        )}
      </div>
    </Modal>
  )
}
