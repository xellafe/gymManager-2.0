import React from 'react'
import Tooltip from '../ui/Tooltip'

/** Nome su una riga sola: se è tagliato, il suggerimento lo mostra per intero. */
export default function NomeTagliato({
  testo,
  className = '',
}: {
  testo: string
  className?: string
}): React.JSX.Element {
  return (
    <Tooltip testo={testo} soloSeTagliato>
      <span className={`block truncate ${className}`}>{testo}</span>
    </Tooltip>
  )
}
