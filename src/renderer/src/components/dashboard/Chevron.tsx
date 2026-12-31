import React from 'react'
import Icona from '../ui/Icona'

/** Freccia che dichiara la riga come apribile anche senza passarci sopra col mouse. */
export default function Chevron(): React.JSX.Element {
  return (
    <Icona
      nome="chevron-right"
      misura={16}
      className="text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-gray-100 transition-colors"
    />
  )
}
