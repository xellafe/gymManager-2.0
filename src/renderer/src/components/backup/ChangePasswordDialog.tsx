import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
import { inputClass, labelClass, aiutoClass, alertErrorClass, alertSuccessClass, piedeFinestraClass } from '../ui/form-classes'

interface ChangePasswordDialogProps {
  isOpen: boolean
  onClose: () => void
}

export default function ChangePasswordDialog({
  isOpen,
  onClose,
}: ChangePasswordDialogProps): React.JSX.Element {
  const { t } = useTranslation()
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  function handleClose(): void {
    if (isLoading) return
    setOldPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setError(null)
    setSuccess(false)
    onClose()
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)
    if (newPassword.length < 8) {
      setError(t('backup.cambia_password_errore_lunghezza'))
      return
    }
    if (newPassword !== confirmPassword) {
      setError(t('backup.cambia_password_errore_conferma'))
      return
    }
    setIsLoading(true)
    try {
      await window.api.db.changePassword(oldPassword, newPassword)
      setSuccess(true)
      setOldPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('PASSWORD_WRONG')) {
        setError(t('backup.cambia_password_errore_vecchia'))
      } else {
        setError(t('backup.cambia_password_errore_generico'))
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={t('backup.cambia_password_titolo')} maxWidth="max-w-lg" senzaPulsanteChiudi>
      {success ? (
        <div className="space-y-6">
          <div role="status" aria-live="polite" className={alertSuccessClass}>
            {t('backup.cambia_password_completato')}
          </div>
          <div className={piedeFinestraClass}>
            <Button variant="primary" onClick={handleClose}>
              {t('common.close')}
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t('backup.cambia_password_descrizione')}
          </p>
          <div>
            <label htmlFor="cpw-old" className={labelClass}>
              {t('backup.cambia_password_vecchia')}
            </label>
            <input
              id="cpw-old"
              type="password"
              autoComplete="current-password"
              value={oldPassword}
              onChange={(e) => { setOldPassword(e.target.value); setError(null) }}
              disabled={isLoading}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="cpw-new" className={labelClass}>
              {t('backup.cambia_password_nuova')}
            </label>
            <input
              id="cpw-new"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => { setNewPassword(e.target.value); setError(null) }}
              disabled={isLoading}
              className={inputClass}
            />
            <p className={aiutoClass}>{t('backup.cambia_password_hint')}</p>
          </div>
          <div>
            <label htmlFor="cpw-confirm" className={labelClass}>
              {t('backup.cambia_password_conferma')}
            </label>
            <input
              id="cpw-confirm"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); setError(null) }}
              disabled={isLoading}
              className={inputClass}
            />
          </div>
          {error !== null && (
            <div role="alert" className={alertErrorClass}>
              {error}
            </div>
          )}
          <div className={piedeFinestraClass}>
            <Button variant="secondary" onClick={handleClose} disabled={isLoading}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" type="submit" disabled={isLoading}>
              {isLoading ? t('common.loading') : t('backup.cambia_password_pulsante')}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
