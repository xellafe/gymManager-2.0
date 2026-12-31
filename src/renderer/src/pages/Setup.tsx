import React, { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '../components/ui/Button'
import ChiaveRecuperoModal from '../components/sicurezza/ChiaveRecuperoModal'
import PinInput from '../components/sicurezza/PinInput'
import { PIN_REGEX } from '../components/sicurezza/pin'
import Icona from '../components/ui/Icona'
import { inputClass, labelClass, alertErrorClass, aiutoClass } from '../components/ui/form-classes'

type SetupState = 'idle' | 'submitting' | 'error'
type SetupPhase = 'password' | 'chiave' | 'pin'

interface SetupPageProps {
  onReady: () => void
}

export default function SetupPage({ onReady }: SetupPageProps): React.JSX.Element {
  const { t } = useTranslation()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [status, setStatus] = useState<SetupState>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const [phase, setPhase] = useState<SetupPhase>('password')
  const [chiave, setChiave] = useState('')
  const [pin, setPin] = useState('')
  const [pinConferma, setPinConferma] = useState('')
  const [pinVisibile, setPinVisibile] = useState(false)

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

  function validate(): string | null {
    if (password.length < 8) {
      return t('setup.too_short')
    }
    if (password !== confirm) {
      return t('setup.mismatch')
    }
    return null
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setErrorMessage('')

    const validationError = validate()
    if (validationError !== null) {
      setErrorMessage(validationError)
      return
    }

    setStatus('submitting')
    try {
      await window.api.db.setup(password)
    } catch (err) {
      setStatus('error')
      const message = err instanceof Error ? err.message : ''
      setErrorMessage(
        message.includes('DB_APERTURA_FALLITA') ? t('app.db_apertura_fallita') : t('setup.error')
      )
      return
    }
    // DB creato: se la chiave non si genera, si prosegue (l'invito comparirà nella dashboard).
    try {
      setChiave(await window.api.sicurezza.generaChiaveRecupero(password))
      setPhase('chiave')
    } catch {
      onReady()
    }
  }

  /** Dopo la conferma della chiave: passo PIN se disponibile, altrimenti dashboard. */
  async function handleChiaveSalvata(): Promise<void> {
    setChiave('')
    setStatus('idle')
    try {
      const stato = await window.api.sicurezza.stato()
      if (stato.pinDisponibile) {
        setPhase('pin')
        return
      }
    } catch {
      // non bloccante: si prosegue senza il passo PIN
    }
    onReady()
  }

  async function handlePinSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setErrorMessage('')
    if (!PIN_REGEX.test(pin)) {
      setErrorMessage(t('sicurezza.pin_formato'))
      return
    }
    if (pin !== pinConferma) {
      setErrorMessage(t('sicurezza.pin_mismatch'))
      return
    }
    setStatus('submitting')
    try {
      await window.api.sicurezza.impostaPin(password, pin)
      onReady()
    } catch {
      setStatus('error')
      setErrorMessage(t('sicurezza.errore_generico'))
    }
  }

  const isSubmitting = status === 'submitting'

  return (
    <div className="ambient-canvas h-full overflow-y-auto">
      <div className="min-h-full flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          {/* Header / Logo */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-lg bg-primary-600 mb-4">
              <Icona nome="presentation-analytics" misura={32} className="text-white" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
              {t('setup.title')}
            </h1>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{t('setup.subtitle')}</p>
          </div>

          {/* Card */}
          <div className="card p-8">
            {phase === 'pin' ? (
              <form
                data-testid="pin-form"
                onSubmit={(e) => {
                  void handlePinSubmit(e)
                }}
                noValidate
              >
                <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">
                  {t('sicurezza.setup_pin_titolo')}
                </h2>
                <p className="mb-6 text-sm text-gray-600 dark:text-gray-400">
                  {t('sicurezza.pin_descrizione')}
                </p>
                <div className="mb-6">
                  <label
                    id="setup-pin-label"
                    htmlFor="setup-pin-1"
                    className={labelClass}
                  >
                    {t('sicurezza.pin_label')}
                  </label>
                  <PinInput
                    idPrefix="setup-pin"
                    testId="pin-input"
                    value={pin}
                    onChange={setPin}
                    visibile={pinVisibile}
                    disabled={isSubmitting}
                    autoFocus
                  />
                  <p className={aiutoClass}>
                    {t('sicurezza.pin_hint')}
                  </p>
                </div>
                <div className="mb-6">
                  <label
                    id="setup-pin-conferma-label"
                    htmlFor="setup-pin-conferma-1"
                    className={labelClass}
                  >
                    {t('sicurezza.pin_conferma_label')}
                  </label>
                  <PinInput
                    idPrefix="setup-pin-conferma"
                    testId="pin-confirm-input"
                    value={pinConferma}
                    onChange={setPinConferma}
                    visibile={pinVisibile}
                    disabled={isSubmitting}
                  />
                </div>
                {errorMessage && (
                  <div role="alert" className={`mb-6 ${alertErrorClass}`}>
                    {errorMessage}
                  </div>
                )}
                <div className="flex gap-4">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    type="button"
                    data-testid="pin-salta"
                    onClick={onReady}
                    disabled={isSubmitting}
                  >
                    {t('sicurezza.pin_salta')}
                  </Button>
                  <Button
                    variant="primary"
                    className="flex-1"
                    type="submit"
                    data-testid="pin-imposta"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? t('common.loading') : t('sicurezza.pin_imposta')}
                  </Button>
                </div>
              </form>
            ) : (
            <form data-testid="setup-form" onSubmit={handleSubmit} noValidate>
              {/* Campo password */}
              <div className="mb-6">
                <label
                  htmlFor="password"
                  className={labelClass}
                >
                  {t('setup.password_label')}
                </label>
                <input
                  id="password"
                  data-testid="password-input"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isSubmitting}
                  className={inputClass}
                  required
                />
              </div>

              {/* Campo conferma */}
              <div className="mb-6">
                <label
                  htmlFor="confirm"
                  className={labelClass}
                >
                  {t('setup.confirm_label')}
                </label>
                <input
                  id="confirm"
                  data-testid="password-confirm-input"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  disabled={isSubmitting}
                  className={inputClass}
                  required
                />
              </div>

              {/* Messaggio di errore */}
              {errorMessage && (
                <div role="alert" className={`mb-6 ${alertErrorClass}`}>
                  {errorMessage}
                </div>
              )}

              {/* Hint password */}
              <p className="mb-6 text-sm text-gray-600 dark:text-gray-400">{t('setup.password_hint')}</p>

              {/* Bottone submit */}
              <Button
                variant="primary"
                className="w-full"
                type="submit"
                data-testid="setup-submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? t('common.loading') : t('setup.submit')}
              </Button>
            </form>
            )}
          </div>
        </div>

        {phase === 'chiave' && (
          <ChiaveRecuperoModal
            chiave={chiave}
            onClose={() => {
              void handleChiaveSalvata()
            }}
          />
        )}
      </div>
    </div>
  )
}
