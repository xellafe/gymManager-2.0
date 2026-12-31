import React, { createContext, useContext, useLayoutEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import Icona from './Icona'
import { linkClass } from './form-classes'

interface TestataContextValue {
  slotTitolo: HTMLElement | null
  slotAzioni: HTMLElement | null
  setSlotTitolo: (nodo: HTMLElement | null) => void
  setSlotAzioni: (nodo: HTMLElement | null) => void
  /** Vero se una pagina sta mettendo il proprio titolo al posto di quello della Shell. */
  titoloSostituito: boolean
  sostituisciTitolo: () => () => void
}

const TestataContext = createContext<TestataContextValue | null>(null)

/** Collega la barra in cima alla pagina con titolo e azioni dichiarati dalle pagine. */
export function TestataProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [slotTitolo, setSlotTitolo] = useState<HTMLElement | null>(null)
  const [slotAzioni, setSlotAzioni] = useState<HTMLElement | null>(null)
  const [sostituzioni, setSostituzioni] = useState(0)

  // Funzione stabile: è la dipendenza dell'effetto di TitoloTestata
  const [sostituisciTitolo] = useState(() => (): (() => void) => {
    setSostituzioni((n) => n + 1)
    return () => setSostituzioni((n) => n - 1)
  })

  const valore = useMemo<TestataContextValue>(
    () => ({
      slotTitolo,
      slotAzioni,
      setSlotTitolo,
      setSlotAzioni,
      titoloSostituito: sostituzioni > 0,
      sostituisciTitolo,
    }),
    [slotTitolo, slotAzioni, sostituzioni, sostituisciTitolo],
  )

  return <TestataContext.Provider value={valore}>{children}</TestataContext.Provider>
}

const titoloClass = 'truncate text-2xl font-semibold tracking-tight text-gray-900 dark:text-gray-100'

/** La barra alta 64 px: titolo a sinistra, azioni della pagina a destra. */
export function BarraTestata({ titolo }: { titolo: string }): React.JSX.Element {
  const ctx = useContext(TestataContext)
  return (
    <header className="flex items-center gap-4 min-h-16 py-0.5 shrink-0 px-8 max-[1199px]:px-4 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
      {!ctx?.titoloSostituito && <h2 className={titoloClass}>{titolo}</h2>}
      <div ref={ctx?.setSlotTitolo} className="flex items-center gap-4 min-w-0 empty:hidden" />
      <div ref={ctx?.setSlotAzioni} className="ml-auto flex shrink-0 items-center gap-2" />
    </header>
  )
}

/** Pulsanti della pagina, mostrati a destra nella testata. */
export function AzioniTestata({ children }: { children: React.ReactNode }): React.ReactNode {
  const ctx = useContext(TestataContext)
  if (!ctx) return children
  return ctx.slotAzioni ? createPortal(children, ctx.slotAzioni) : null
}

interface TitoloTestataProps {
  /** Collegamento per tornare indietro: «‹ etichetta | titolo». */
  indietro?: { etichetta: string; onClick: () => void; 'data-testid'?: string }
  children: React.ReactNode
}

/** Titolo di una vista interna, al posto del nome della sezione. */
export function TitoloTestata({ indietro, children }: TitoloTestataProps): React.ReactNode {
  const ctx = useContext(TestataContext)
  const sostituisciTitolo = ctx?.sostituisciTitolo

  // Prima del disegno, per non mostrare i due titoli insieme
  useLayoutEffect(() => sostituisciTitolo?.(), [sostituisciTitolo])

  const contenuto = (
    <>
      {indietro && (
        <>
          <button
            type="button"
            onClick={indietro.onClick}
            data-testid={indietro['data-testid']}
            className={`${linkClass} inline-flex shrink-0 items-center gap-1 min-h-10 text-sm`}
          >
            <Icona nome="chevron-left" misura={16} />
            {indietro.etichetta}
          </button>
          <span aria-hidden="true" className="w-px h-6 shrink-0 bg-gray-300 dark:bg-gray-700" />
        </>
      )}
      <h2 className={titoloClass}>{children}</h2>
    </>
  )

  if (!ctx) return <div className="flex items-center gap-4 min-w-0">{contenuto}</div>
  return ctx.slotTitolo ? createPortal(contenuto, ctx.slotTitolo) : null
}
