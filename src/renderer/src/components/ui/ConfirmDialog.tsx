import React, { useId } from 'react'
import { useTranslation } from 'react-i18next'
import Modal from './Modal'
import Button from './Button'
import { alertErrorClass, piedeFinestraClass } from './form-classes'

interface ConfirmDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  /** Usa variante danger per azioni distruttive */
  variant?: 'default' | 'danger'
  isLoading?: boolean
  /** Messaggio d'errore da mostrare nel dialog senza chiuderlo (es. vincolo violato). */
  errorMessage?: string | null
}

export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  variant = 'default',
  isLoading = false,
  errorMessage = null,
}: ConfirmDialogProps): React.JSX.Element | null {
  const { t } = useTranslation()
  const messageId = useId()

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="max-w-md" describedById={messageId} senzaPulsanteChiudi>
      <div className="space-y-6">
        <p id={messageId} className="text-sm text-gray-600 dark:text-gray-300">{message}</p>

        {errorMessage && (
          <div
            role="alert"
            className={alertErrorClass}
          >
            {errorMessage}
          </div>
        )}

        <div className={piedeFinestraClass}>
          <Button data-autofocus onClick={onClose} disabled={isLoading}>
            {cancelLabel ?? t('common.cancel')}
          </Button>
          <Button variant={variant === 'danger' ? 'dangerSolid' : 'primary'} onClick={onConfirm} disabled={isLoading}>
            {isLoading ? t('common.loading') : (confirmLabel ?? t('common.confirm'))}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
