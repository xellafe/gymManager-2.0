import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
import { alertErrorClass, alertSuccessClass, piedeFinestraClass, bordoCampo, inputClass, labelClass, aiutoClass, alertWarningClass } from '../ui/form-classes'

interface ResetPasswordDialogProps {
  isOpen: boolean
  onClose: () => void
}

type Step = 1 | 2

export default function ResetPasswordDialog({
  isOpen,
  onClose,
}: ResetPasswordDialogProps): React.JSX.Element | null {
  const { t } = useTranslation()

  const [step, setStep] = useState<Step>(1)
  const [checkboxConfirmed, setCheckboxConfirmed] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  function handleClose(): void {
    if (isLoading) return
    // Resetta tutto allo stato iniziale
    setStep(1)
    setCheckboxConfirmed(false)
    setNewPassword('')
    setConfirmPassword('')
    setError(null)
    setSuccess(false)
    onClose()
  }

  function handleContinua(): void {
    if (!checkboxConfirmed) return
    setError(null)
    setStep(2)
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)

    if (newPassword.length < 8) {
      setError(t('backup.reset_errore_password_corta'))
      return
    }
    if (newPassword !== confirmPassword) {
      setError(t('backup.reset_errore_password_mismatch'))
      return
    }

    setIsLoading(true)
    try {
      await window.api.backup.reset({ nuovaPassword: newPassword })
      setSuccess(true)
      setTimeout(() => {
        if ('restart' in window.api.app) {
          void (window.api.app as { restart?: () => void }).restart?.()
        } else {
          window.location.reload()
        }
      }, 2000)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      setError(message || t('common.error_generic'))
    } finally {
      setIsLoading(false)
    }
  }

  const effectsList = t('backup.reset_step1_effetti', { returnObjects: true }) as string[]

  const title =
    step === 1
      ? t('backup.reset_step1_titolo')
      : t('backup.reset_step2_titolo')

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={title} maxWidth="max-w-lg" senzaPulsanteChiudi={!success}>
      {success ? (
        <div
          role="status"
          aria-live="polite"
          className={alertSuccessClass}
        >
          {t('backup.reset_completato')}
        </div>
      ) : step === 1 ? (
        /* ── Step 1: Avvisi ─────────────────────────────────────────────── */
        <div className="space-y-6">
          {/* Box avviso rosso */}
          <div
            role="alert"
            className="rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-4 py-3"
          >
            <p className="text-sm font-semibold text-red-700 dark:text-red-400 mb-2">
              {t('backup.reset_step1_avviso')}
            </p>
            <ul className="list-disc list-inside space-y-1">
              {effectsList.map((effect, idx) => (
                <li key={idx} className="text-sm text-red-700 dark:text-red-400">
                  {effect}
                </li>
              ))}
            </ul>
          </div>

          {/* Checkbox conferma */}
          <label className="flex items-start gap-4 cursor-pointer">
            <input
              type="checkbox"
              checked={checkboxConfirmed}
              onChange={(e) => setCheckboxConfirmed(e.target.checked)}
              className={`mt-1 w-4 h-4 rounded ${bordoCampo} dark:bg-surface-raised text-red-600 focus:ring-red-500 focus:ring-2 cursor-pointer shrink-0`}
            />
            <span className="text-sm text-gray-700 dark:text-gray-300 select-none">
              {t('backup.reset_step1_checkbox')}
            </span>
          </label>

          {/* Azioni */}
          <div className={piedeFinestraClass}>
            <Button data-autofocus variant="secondary" onClick={handleClose}>
              {t('common.cancel')}
            </Button>
            <Button variant="dangerSolid" onClick={handleContinua} disabled={!checkboxConfirmed}>
              {t('backup.reset_step1_continua')}
            </Button>
          </div>
        </div>
      ) : (
        /* ── Step 2: Nuova password ─────────────────────────────────────── */
        <form onSubmit={(e) => { void handleSubmit(e) }} noValidate>
          <div className="space-y-6">
            {/* Avviso warning */}
            <div className={alertWarningClass}>
              {t('backup.reset_step2_avviso')}
            </div>

            {/* Nuova password */}
            <div>
              <label
                htmlFor="reset-new-password"
                className={labelClass}
              >
                {t('backup.reset_step2_nuova')}
              </label>
              <input
                id="reset-new-password"
                type="password"
                autoFocus
                value={newPassword}
                onChange={(e) => { setNewPassword(e.target.value); setError(null) }}
                disabled={isLoading}
                autoComplete="new-password"
                minLength={8}
                className={inputClass}
              />
              <p className={aiutoClass}>
                {t('backup.cambia_password_hint')}
              </p>
            </div>

            {/* Conferma password */}
            <div>
              <label
                htmlFor="reset-confirm-password"
                className={labelClass}
              >
                {t('backup.reset_step2_conferma')}
              </label>
              <input
                id="reset-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => { setConfirmPassword(e.target.value); setError(null) }}
                disabled={isLoading}
                autoComplete="new-password"
                className={inputClass}
              />
            </div>

            {/* Errore */}
            {error !== null && (
              <div role="alert" className={alertErrorClass}>
                {error}
              </div>
            )}

            {/* Azioni */}
            <div className={piedeFinestraClass}>
              <Button variant="secondary" onClick={handleClose} disabled={isLoading}>
                {t('common.cancel')}
              </Button>
              <Button variant="dangerSolid" type="submit" disabled={isLoading}>
                {isLoading ? t('common.loading') : t('backup.reset_step2_conferma_btn')}
              </Button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  )
}
