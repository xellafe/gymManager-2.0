import React from 'react'

/** Freccia che dichiara la riga come apribile anche senza passarci sopra col mouse. */
export default function Chevron(): React.JSX.Element {
  return (
    <svg
      className="w-4 h-4 shrink-0 text-gray-400 dark:text-gray-500 group-hover:text-gray-700 dark:group-hover:text-gray-200 transition-colors"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={2}
      stroke="currentColor"
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
    </svg>
  )
}
