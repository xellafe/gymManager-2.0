import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Button from './Button'
import Tooltip from './Tooltip'
import Icona from './Icona'
import Spinner from './Spinner'

export interface VoceMenu {
  label: string
  onClick: () => void
  /** Azione distruttiva: in rosso e separata dalle altre. */
  pericolosa?: boolean
  disabled?: boolean
  /** Perché la voce è disabilitata: si legge sotto il nome. */
  motivo?: string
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
  /** Azione in corso: la rotella copre l'icona "⋯" e il menu non si apre. */
  inCorso?: boolean
  'data-testid'?: string
}

/** Passo tra le voci (40 px di voce più 8 di distanza) e riga in più del motivo: stima dello spazio. */
const ALTEZZA_VOCE = 48
const ALTEZZA_MOTIVO = 40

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
export default function MenuAzioni({ voci, etichetta, testo, inCorso = false, 'data-testid': dataTestId }: MenuAzioniProps): React.JSX.Element {
  const menuId = useId()
  const [aperto, setAperto] = useState(false)
  const [posizione, setPosizione] = useState<Posizione | null>(null)
  const pulsante = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  const vociAttive = voci.filter((v) => !v.disabled)
  // Con sole voci disabilitate ma spiegate il menu si apre comunque, per leggere il perché
  const inutile = vociAttive.length === 0 && !voci.some((v) => v.motivo)
  const righeMotivo = voci.filter((v) => v.disabled && v.motivo).length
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
    const altezzaStimata = voci.length * ALTEZZA_VOCE + righeMotivo * ALTEZZA_MOTIVO + 24
    const right = window.innerWidth - r.right
    setPosizione(
      r.bottom + altezzaStimata > window.innerHeight && r.top > altezzaStimata
        ? { bottom: window.innerHeight - r.top + 4, right }
        : { top: r.bottom + 4, right },
    )
  }, [aperto, voci.length, righeMotivo])

  // Alla prima apertura il menu esiste solo dopo il calcolo della posizione: il focus va dato allora
  const visibile = aperto && posizione !== null
  useEffect(() => {
    if (!visibile) return
    const voce = '[role="menuitem"]:not([disabled])'
    const prima =
      menu.current?.querySelector<HTMLButtonElement>(`${voce}:not([aria-disabled])`) ??
      menu.current?.querySelector<HTMLButtonElement>(voce)
    ;(prima ?? menu.current)?.focus()
  }, [visibile])

  useEffect(() => {
    if (!aperto) return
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
    const motivo = v.disabled ? v.motivo : undefined
    // Dall'indice e non dal nome: gli spazi spezzerebbero la lista di id degli attributi aria
    const idNome = `${menuId}-${voci.indexOf(v)}-nome`
    const idMotivo = `${menuId}-${voci.indexOf(v)}-motivo`
    return (
      <button
        key={v.label}
        type="button"
        role="menuitem"
        // Con un motivo la voce resta raggiungibile da tastiera, così il perché si può leggere
        disabled={v.disabled && !motivo}
        aria-disabled={motivo ? true : undefined}
        aria-labelledby={motivo ? idNome : undefined}
        aria-describedby={motivo ? idMotivo : undefined}
        data-testid={v['data-testid']}
        onClick={() => {
          if (motivo) return
          chiudi(true)
          v.onClick()
        }}
        className={[
          'w-full flex flex-col items-start justify-center shrink-0 min-h-10 px-4 py-2 rounded-lg text-left text-sm whitespace-nowrap focus:outline-none disabled:cursor-not-allowed aria-disabled:cursor-not-allowed',
          // Con il motivo niente trasparenza: la spiegazione deve restare leggibile
          motivo
            ? 'text-gray-600 dark:text-gray-400 focus-visible:bg-gray-100 dark:focus-visible:bg-gray-700 dark:focus-visible:text-gray-300'
            : 'disabled:opacity-50',
          motivo
            ? ''
            : v.pericolosa
              ? 'text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 focus-visible:bg-red-50 dark:focus-visible:bg-red-900/20'
              : 'text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 focus-visible:bg-gray-100 dark:focus-visible:bg-gray-700',
        ].join(' ')}
      >
        <span id={idNome}>{v.label}</span>
        {motivo && (
          <span id={idMotivo} className="max-w-[16rem] whitespace-normal">
            {motivo}
          </span>
        )}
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
          disabled={inutile}
          data-testid={dataTestId}
        >
          {testo}
          <Icona nome="chevron-down" misura={16} />
        </Button>
      ) : (
        <Tooltip testo={etichetta}>
          <button
            ref={pulsante}
            type="button"
            onClick={() => {
              if (!inCorso) setAperto((v) => !v)
            }}
            // Non disabled: il pulsante perderebbe il focus appena restituito dal menu
            aria-disabled={inCorso || undefined}
            aria-busy={inCorso || undefined}
            aria-haspopup="menu"
            aria-expanded={aperto}
            aria-controls={aperto ? menuId : undefined}
            aria-label={etichetta}
            disabled={inutile}
            data-testid={dataTestId}
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-40 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed"
          >
            {/* L'icona resta al suo posto, invisibile: la riga non cambia altezza */}
            <span className={`inline-flex ${inCorso ? 'opacity-0' : ''}`}>
              <Icona nome="dots" />
            </span>
            {inCorso && (
              <span className="absolute inset-0 flex items-center justify-center">
                <Spinner label={null} />
              </span>
            )}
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
            tabIndex={-1}
            onKeyDown={handleKeyDown}
            style={{ position: 'fixed', top: posizione.top, bottom: posizione.bottom, right: posizione.right }}
            className="z-50 flex flex-col gap-2 min-w-[13rem] rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-surface-raised p-2 shadow-raised focus:outline-none"
          >
            {normali.map(renderVoce)}
            {normali.length > 0 && pericolose.length > 0 && (
              <div role="separator" className="mx-2 border-t border-gray-100 dark:border-gray-700" />
            )}
            {pericolose.map(renderVoce)}
          </div>,
          document.body,
        )}
    </>
  )
}
