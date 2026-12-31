import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Button from './Button'
import Tooltip from './Tooltip'

export interface VoceMenu {
  label: string
  onClick: () => void
  /** Azione distruttiva: in rosso e separata dalle altre. */
  pericolosa?: boolean
  disabled?: boolean
  'data-testid'?: string
}

interface MenuAzioniProps {
  voci: VoceMenu[]
  /** Nome accessibile del pulsante (es. "Azioni: Iscrizione annuale"). */
  etichetta: string
  /**
   * Testo visibile sul pulsante. Senza testo il pulsante è l'icona "⋯", adatta alla fine di una riga.
   */
  testo?: string
  'data-testid'?: string
}

/** Altezza di una voce (min-h-11 = 44px): voci ben distanziate e facili da colpire. */
const ALTEZZA_VOCE = 44

interface Posizione {
  top?: number
  bottom?: number
  right: number
}

/**
 * Menu di azioni a comparsa, allineato a destra del pulsante. Si apre sopra il pulsante se sotto
 * non c'è spazio, è disegnato fuori dai contenitori (non viene tagliato da tabelle e riquadri),
 * e si usa da tastiera: frecce per scorrere, Esc per chiudere tornando al pulsante.
 */
export default function MenuAzioni({ voci, etichetta, testo, 'data-testid': dataTestId }: MenuAzioniProps): React.JSX.Element {
  const menuId = useId()
  const [aperto, setAperto] = useState(false)
  const [posizione, setPosizione] = useState<Posizione | null>(null)
  const pulsante = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  const vociAttive = voci.filter((v) => !v.disabled)
  const normali = voci.filter((v) => !v.pericolosa)
  const pericolose = voci.filter((v) => v.pericolosa)

  function chiudi(restituisciFocus: boolean): void {
    setAperto(false)
    if (restituisciFocus) pulsante.current?.focus()
  }

  // Posizione calcolata all'apertura, prima del disegno, per evitare sfarfallii
  useLayoutEffect(() => {
    if (!aperto || !pulsante.current) return
    const r = pulsante.current.getBoundingClientRect()
    const altezzaStimata = voci.length * ALTEZZA_VOCE + 24
    const right = window.innerWidth - r.right
    setPosizione(
      r.bottom + altezzaStimata > window.innerHeight && r.top > altezzaStimata
        ? { bottom: window.innerHeight - r.top + 4, right }
        : { top: r.bottom + 4, right },
    )
  }, [aperto, voci.length])

  useEffect(() => {
    if (!aperto) return
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not([disabled])')?.focus()
    function fuori(e: MouseEvent): void {
      const target = e.target as Node
      if (!menu.current?.contains(target) && !pulsante.current?.contains(target)) chiudi(false)
    }
    // Il menu è in posizione fissa: a scorrimento o ridimensionamento si chiude
    function sposta(): void {
      chiudi(false)
    }
    document.addEventListener('mousedown', fuori)
    window.addEventListener('scroll', sposta, true)
    window.addEventListener('resize', sposta)
    return () => {
      document.removeEventListener('mousedown', fuori)
      window.removeEventListener('scroll', sposta, true)
      window.removeEventListener('resize', sposta)
    }
  }, [aperto])

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>): void {
    const elementi = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') ?? [])
    const i = elementi.indexOf(document.activeElement as HTMLButtonElement)
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      chiudi(true)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      elementi[(i + 1) % elementi.length]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      elementi[(i - 1 + elementi.length) % elementi.length]?.focus()
    } else if (e.key === 'Home') {
      e.preventDefault()
      elementi[0]?.focus()
    } else if (e.key === 'End') {
      e.preventDefault()
      elementi[elementi.length - 1]?.focus()
    } else if (e.key === 'Tab') {
      chiudi(false)
    }
  }

  function renderVoce(v: VoceMenu): React.JSX.Element {
    return (
      <button
        key={v.label}
        type="button"
        role="menuitem"
        disabled={v.disabled}
        data-testid={v['data-testid']}
        onClick={() => {
          chiudi(true)
          v.onClick()
        }}
        className={[
          'w-full flex items-center min-h-11 px-3 py-3 rounded-md text-left text-sm whitespace-nowrap focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed',
          v.pericolosa
            ? 'text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 focus-visible:bg-red-50 dark:focus-visible:bg-red-900/20'
            : 'text-gray-800 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus-visible:bg-gray-100 dark:focus-visible:bg-gray-700',
        ].join(' ')}
      >
        {v.label}
      </button>
    )
  }

  return (
    <>
      {testo ? (
        <Button
          ref={pulsante}
          variant="secondary"
          onClick={() => setAperto((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={aperto}
          aria-controls={aperto ? menuId : undefined}
          aria-label={etichetta === testo ? undefined : etichetta}
          disabled={vociAttive.length === 0}
          data-testid={dataTestId}
        >
          {testo}
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
          </svg>
        </Button>
      ) : (
        <Tooltip testo={etichetta}>
          <button
            ref={pulsante}
            type="button"
            onClick={() => setAperto((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={aperto}
            aria-controls={aperto ? menuId : undefined}
            aria-label={etichetta}
            disabled={vociAttive.length === 0}
            data-testid={dataTestId}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="4" cy="10" r="1.6" />
              <circle cx="10" cy="10" r="1.6" />
              <circle cx="16" cy="10" r="1.6" />
            </svg>
          </button>
        </Tooltip>
      )}
      {aperto &&
        posizione &&
        createPortal(
          <div
            ref={menu}
            id={menuId}
            role="menu"
            aria-label={etichetta}
            onKeyDown={handleKeyDown}
            style={{ position: 'fixed', top: posizione.top, bottom: posizione.bottom, right: posizione.right }}
            className="z-50 min-w-[14rem] rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-2 shadow-raised shadow-gray-900/10"
          >
            {normali.map(renderVoce)}
            {normali.length > 0 && pericolose.length > 0 && (
              <div role="separator" className="my-2 mx-1 border-t border-gray-100 dark:border-gray-700" />
            )}
            {pericolose.map(renderVoce)}
          </div>,
          document.body,
        )}
    </>
  )
}
