import React from 'react'
import Icona from '../ui/Icona'

/** Freccia che dichiara la riga come apribile anche senza passarci sopra col mouse. */
export default function Chevron(): React.JSX.Element {
  return (
    <Icona
      nome="chevron-right"
      misura={16}
      className="text-gray-400 dark:text-gray-500 group-hover:text-gray-700 dark:group-hover:text-gray-200 transition-colors"
    />
  )
}
