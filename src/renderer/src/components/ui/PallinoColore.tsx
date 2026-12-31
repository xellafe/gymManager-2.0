import React from 'react'

/** Colori ammessi: esadecimali CSS (#rgb, #rrggbb, con o senza alfa), come li salva il catalogo. */
const COLORE_ESADECIMALE = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i

export function coloreValido(colore: string | null | undefined): colore is string {
  return typeof colore === 'string' && COLORE_ESADECIMALE.test(colore)
}

interface PallinoColoreProps {
  colore: string | null | undefined
  className?: string
}

/**
 * Quadratino («pallino») del colore di un tipo di abbonamento, da mettere accanto al nome. È solo decorativo
 * (il nome resta sempre visibile): il colore non è mai l'unico modo per distinguere le voci.
 * Il bordo sottile lo tiene visibile anche quando il colore è vicino allo sfondo, in entrambi i temi.
 */
export default function PallinoColore({ colore, className = 'w-4 h-4' }: PallinoColoreProps): React.JSX.Element | null {
  if (!coloreValido(colore)) return null
  return (
    <span
      aria-hidden="true"
      data-pallino-colore={colore}
      className={`inline-block shrink-0 rounded-sm ring-1 ring-inset ring-black/15 dark:ring-white/25 ${className}`}
      style={{ backgroundColor: colore }}
    />
  )
}
