import React from 'react'

interface SectionProps {
  title: React.ReactNode
  /** Riga di spiegazione sotto il titolo. */
  sottotitolo?: string
  /** Sezione principale della pagina: titolo 20/28 e testata alta 72 px. */
  titoloGrande?: boolean
  /** Pulsanti o controlli allineati a destra nella testata. */
  actions?: React.ReactNode
  children: React.ReactNode
  /** Senza padding interno: per tabelle ed elenchi a tutta larghezza. */
  flush?: boolean
  className?: string
  /** Sezione raggiungibile da un indice: riceve anche il focus quando ci si arriva. */
  id?: string
  'data-testid'?: string
}

/** Riquadro con testata: il contenitore standard delle sezioni di pagina. */
export default function Section({
  title,
  sottotitolo,
  titoloGrande = false,
  actions,
  children,
  flush = false,
  className = '',
  id,
  'data-testid': dataTestId,
}: SectionProps): React.JSX.Element {
  return (
    <section
      id={id}
      tabIndex={id ? -1 : undefined}
      className={`card overflow-hidden focus:outline-none ${className}`}
      data-testid={dataTestId}
    >
      <div className={`flex flex-wrap items-center justify-between gap-4 px-6 py-4 ${titoloGrande ? 'min-h-[4.5rem]' : ''}`}>
        <div className="min-w-0">
          <h3
            className={`font-semibold text-gray-900 dark:text-gray-100 ${titoloGrande ? 'text-lg tracking-tight' : 'text-base'}`}
          >
            {title}
          </h3>
          {sottotitolo && <p className="text-sm text-gray-600 dark:text-gray-400">{sottotitolo}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {/* A tutta larghezza la linea è una sola: l'eventuale intestazione di tabella non la raddoppia */}
      <div
        className={flush ? 'border-t border-gray-200 dark:border-gray-800 [&_thead_th]:border-t-0' : 'px-6 pb-6'}
      >
        {children}
      </div>
    </section>
  )
}
