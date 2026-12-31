import React from 'react'
import { useTranslation } from 'react-i18next'
import Icona from './Icona'

interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  /** Nome accessibile del campo; senza, vale il segnaposto. */
  label?: string
  autoFocus?: boolean
  /** Campo più alto e con testo più grande, per la ricerca principale di una pagina. */
  grande?: boolean
  'data-testid'?: string
}

export default function SearchInput({
  value,
  onChange,
  placeholder,
  className = '',
  label,
  autoFocus,
  grande = false,
  'data-testid': dataTestId,
}: SearchInputProps): React.JSX.Element {
  const { t } = useTranslation()
  const testo = placeholder ?? t('clienti.cerca')

  return (
    <div className={['relative', className].join(' ')}>
      <span
        className={[
          'absolute inset-y-0 flex items-center pointer-events-none text-gray-500 dark:text-gray-400',
          grande ? 'left-3.5' : 'left-3',
        ].join(' ')}
      >
        <Icona nome="search" misura={grande ? 20 : 16} />
      </span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={testo}
        aria-label={label ?? testo}
        autoFocus={autoFocus}
        data-testid={dataTestId}
        className={[
          'w-full pr-3 rounded-lg border',
          grande ? 'pl-12 py-3 text-base' : 'pl-10 py-2 text-sm',
          'border-gray-300 dark:border-gray-600',
          'bg-white dark:bg-gray-800 dark:[color-scheme:dark]',
          'text-gray-900 dark:text-gray-100',
          'placeholder-gray-500 dark:placeholder-gray-400',
          'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent',
        ].join(' ')}
      />
    </div>
  )
}
