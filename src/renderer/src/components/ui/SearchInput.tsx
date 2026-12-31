import React from 'react'
import { useTranslation } from 'react-i18next'
import Icona from './Icona'
import { inputBase } from './form-classes'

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
      <span className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
        <Icona nome="search" />
      </span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={testo}
        aria-label={label ?? testo}
        autoFocus={autoFocus}
        data-testid={dataTestId}
        // I ! servono: inputBase fissa altezza e rientri del campo normale
        className={`w-full ${inputBase} !pl-12 ${grande ? '!h-12 !text-base' : ''}`}
      />
    </div>
  )
}
