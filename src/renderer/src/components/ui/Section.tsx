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
      className={`rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden ${className}`}
      data-testid={dataTestId}
    >
      <div className="flex items-center justify-between gap-3 px-5 py-3 bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-700">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">{title}</h3>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      <div className={flush ? '' : 'px-5 py-4'}>{children}</div>
    </section>
  )
}
