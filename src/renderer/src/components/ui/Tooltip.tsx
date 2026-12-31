import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

type Lato = 'sopra' | 'destra'
type Elemento = React.ReactElement<React.HTMLAttributes<HTMLElement>>

interface TooltipProps {
  /** Testo del suggerimento; se manca non compare nulla. */
  testo?: string
  /** Lato preferito: «sopra» passa sotto se non c'è spazio. */
  lato?: Lato
  /**
   * Il testo aggiunge informazioni al nome dell'elemento (es. perché un'azione non è disponibile):
   * viene letto anche dagli screen reader. Da omettere se ripete il nome.
   */
  descrive?: boolean
  /** Compare solo se il testo dell'elemento è tagliato. */
  soloSeTagliato?: boolean
  /** Un solo elemento HTML (o un componente che gli inoltra gli eventi). */
  children: Elemento
}

/** Attesa prima di comparire al passaggio del mouse: evita lampeggi attraversando una riga di icone. */
const RITARDO_MS = 400
const DISTANZA = 8

/**
 * Suggerimento a comparsa dell'app, al posto dell'attributo `title` del browser. Compare al passaggio
 * del mouse e quando l'elemento è raggiunto da tastiera; Esc, clic e scorrimento lo chiudono.
 * È disegnato fuori dai contenitori, quindi non viene tagliato da tabelle e riquadri.
 */
export default function Tooltip({
  testo,
  lato = 'sopra',
  descrive = false,
  soloSeTagliato = false,
  children,
}: TooltipProps): React.JSX.Element {
  const id = useId()
  const [ancora, setAncora] = useState<HTMLElement | null>(null)
  const riquadro = useRef<HTMLDivElement>(null)
  const attesa = useRef<number>()
  const visibile = Boolean(testo) && ancora !== null

  const chiudi = useCallback((): void => {
    window.clearTimeout(attesa.current)
    setAncora(null)
  }, [])

  function apri(elemento: HTMLElement, ritardo: number): void {
    window.clearTimeout(attesa.current)
    if (!testo) return
    attesa.current = window.setTimeout(() => {
      const tagliato = elemento.scrollHeight > elemento.clientHeight || elemento.scrollWidth > elemento.clientWidth
      if (!soloSeTagliato || tagliato) setAncora(elemento)
    }, ritardo)
  }

  useEffect(() => () => window.clearTimeout(attesa.current), [])

  // Posizione calcolata prima del disegno, sulle dimensioni reali del riquadro
  useLayoutEffect(() => {
    const el = riquadro.current
    if (!visibile || !ancora || !el) return
    const a = ancora.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    let x = a.left + (a.width - r.width) / 2
    let y = a.top - r.height - DISTANZA
    if (lato === 'destra') {
      x = a.right + DISTANZA
      y = a.top + (a.height - r.height) / 2
    } else if (y < DISTANZA) {
      y = a.bottom + DISTANZA
    }
    el.style.left = `${Math.max(DISTANZA, Math.min(x, window.innerWidth - r.width - DISTANZA))}px`
    el.style.top = `${Math.max(DISTANZA, Math.min(y, window.innerHeight - r.height - DISTANZA))}px`
  }, [visibile, ancora, lato, testo])

  useEffect(() => {
    if (!visibile) return
    function tasto(e: KeyboardEvent): void {
      if (e.key === 'Escape') chiudi()
    }
    document.addEventListener('keydown', tasto)
    window.addEventListener('scroll', chiudi, true)
    window.addEventListener('resize', chiudi)
    return () => {
      document.removeEventListener('keydown', tasto)
      window.removeEventListener('scroll', chiudi, true)
      window.removeEventListener('resize', chiudi)
    }
  }, [visibile, chiudi])

  const p = children.props
  return (
    <>
      {React.cloneElement(children, {
        'aria-describedby': descrive && visibile ? id : p['aria-describedby'],
        onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
          p.onMouseEnter?.(e)
          apri(e.currentTarget, RITARDO_MS)
        },
        onMouseLeave: (e: React.MouseEvent<HTMLElement>) => {
          p.onMouseLeave?.(e)
          chiudi()
        },
        onMouseDown: (e: React.MouseEvent<HTMLElement>) => {
          p.onMouseDown?.(e)
          chiudi()
        },
        onFocus: (e: React.FocusEvent<HTMLElement>) => {
          p.onFocus?.(e)
          // Solo da tastiera: dopo un clic il suggerimento sarebbe d'intralcio
          if (e.currentTarget.matches(':focus-visible')) apri(e.currentTarget, 0)
        },
        onBlur: (e: React.FocusEvent<HTMLElement>) => {
          p.onBlur?.(e)
          chiudi()
        },
      })}
      {visibile &&
        createPortal(
          <div
            ref={riquadro}
            id={id}
            role="tooltip"
            className="pointer-events-none fixed left-0 top-0 z-[70] w-max max-w-xs rounded-lg bg-gray-900 dark:bg-gray-700 px-3 py-2 text-xs font-medium text-white shadow-raised"
          >
            {testo}
          </div>,
          document.body,
        )}
    </>
  )
}
