import React from 'react'
import { useTranslation } from 'react-i18next'

interface SpinnerProps {
  /** Testo accanto alla rotella; default "Caricamento…". Passa null per la sola rotella. */
  label?: string | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizeClasses = {
  sm: 'w-4 h-4 border-2',
  md: 'w-5 h-5 border-2',
  lg: 'w-10 h-10 border-4',
}

/** Indicatore di caricamento standard dell'app, annunciato agli screen reader. */
export default function Spinner({ label, size = 'sm', className = '' }: SpinnerProps): React.JSX.Element {
  const { t } = useTranslation()
  const testo = label === undefined ? t('common.loading') : label
  return (
    <div
      className={`flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 ${className}`}
      role="status"
      aria-live="polite"
    >
      <div
        className={`${sizeClasses[size]} rounded-full border-gray-300 dark:border-gray-600 border-t-primary-600 animate-spin`}
        aria-hidden="true"
      />
      {testo ? <span>{testo}</span> : <span className="sr-only">{t('common.loading')}</span>}
    </div>
  )
}
