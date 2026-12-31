import React from 'react'

interface Props {
  titolo: React.ReactNode
  /** Spiegazione o stato sotto il titolo. */
  children?: React.ReactNode
  /** Pulsanti o controlli a destra. */
  azioni?: React.ReactNode
  titoloId?: string
  'data-testid'?: string
}

/** Riga «titolo, spiegazione, pulsanti» delle schede delle Impostazioni. */
export default function RigaImpostazione({
  titolo,
  children,
  azioni,
  titoloId,
  'data-testid': dataTestId
}: Props): React.JSX.Element {
  return (
    <div
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-gray-100 dark:border-gray-800 py-4 last:pb-0"
      data-testid={dataTestId}
    >
      <div className="min-w-60 flex-1">
        <h4 id={titoloId} className="text-sm font-semibold text-gray-900 dark:text-gray-100">
          {titolo}
        </h4>
        <div className="text-sm text-gray-600 dark:text-gray-400 break-words">{children}</div>
      </div>
      {azioni && <div className="flex flex-wrap items-center gap-2">{azioni}</div>}
    </div>
  )
}
