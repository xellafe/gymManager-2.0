import React from 'react'

interface InterruttoreProps<T extends string> {
  valore: T
  opzioni: { value: T; label: string }[]
  onChange: (value: T) => void
  /** Nome accessibile del gruppo. */
  etichetta: string
}

/** Selettore segmentato: poche scelte alternative, tutte in vista. */
export default function Interruttore<T extends string>({
  valore,
  opzioni,
  onChange,
  etichetta,
}: InterruttoreProps<T>): React.JSX.Element {
  return (
    <div role="group" aria-label={etichetta} className="inline-flex gap-1 p-1 rounded-lg bg-[#EEF0F3] dark:bg-gray-800">
      {opzioni.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === valore}
          onClick={() => onChange(o.value)}
          className="h-10 px-4 rounded-sm text-sm font-medium whitespace-nowrap text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 aria-pressed:bg-white dark:aria-pressed:bg-gray-700 aria-pressed:text-gray-900 dark:aria-pressed:text-gray-50 aria-pressed:shadow-sm transition-colors"
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
