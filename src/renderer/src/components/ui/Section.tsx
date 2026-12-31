import React from 'react'

interface SectionProps {
  title: string
  /** Pulsanti o controlli allineati a destra nella testata. */
  actions?: React.ReactNode
  children: React.ReactNode
  /** Senza padding interno: per tabelle ed elenchi a tutta larghezza. */
  flush?: boolean
  className?: string
  'data-testid'?: string
}

/** Riquadro con testata: il contenitore standard delle sezioni di pagina. */
export default function Section({
  title,
  actions,
  children,
  flush = false,
  className = '',
  'data-testid': dataTestId,
}: SectionProps): React.JSX.Element {
  return (
    <section
      className={`card overflow-hidden ${className}`}
      data-testid={dataTestId}
    >
      <div className="flex items-center justify-between gap-4 px-6 pt-6 pb-4">
        <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">{title}</h3>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      <div className={flush ? '' : 'px-6 pb-6'}>{children}</div>
    </section>
  )
}
