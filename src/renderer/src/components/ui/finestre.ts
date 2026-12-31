/**
 * Tastiera delle finestre, condivisa tra Modal e le finestre che non lo usano. Ogni finestra porta
 * `data-finestra` (il suo z-index): Tab ed Esc spettano solo a quella che sta sopra.
 */
import { useEffect } from 'react'

export const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/** La finestra in cima: `data-finestra` più alto, a parità l'ultima nel documento. */
export function inCima(panel: HTMLElement): boolean {
  let cima: HTMLElement | null = null
  for (const f of document.querySelectorAll<HTMLElement>('[data-finestra]')) {
    if (!cima || Number(f.dataset.finestra) >= Number(cima.dataset.finestra)) cima = f
  }
  return cima === panel.closest('[data-finestra]')
}

/** Tasti già gestiti: chiusa la finestra in cima, quella sotto non deve reagire allo stesso Esc. */
const gestiti = new WeakSet<KeyboardEvent>()

/** Il Tab gira tra i controlli di `ambito`. */
function intrappolaTab(e: KeyboardEvent, ambito: HTMLElement): void {
  const focusables = Array.from(ambito.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement,
  )
  if (focusables.length === 0) {
    e.preventDefault()
    ambito.focus()
    return
  }
  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  const active = document.activeElement as HTMLElement | null
  // Fuori dall'ambito o sul contenitore (es. il pulsante premuto è sparito): si rientra
  const fuori = active === ambito || !ambito.contains(active)
  if (e.shiftKey && (active === first || fuori)) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && (active === last || fuori)) {
    e.preventDefault()
    first.focus()
  }
}

/**
 * Ascolta la tastiera per la finestra di `panelRef`, finché è quella in cima.
 * `ambito` restringe il Tab (es. a una domanda aperta dentro la finestra).
 */
export function useTastieraFinestra(
  attiva: boolean,
  panelRef: React.RefObject<HTMLElement>,
  onEsc?: () => void,
  ambito?: () => HTMLElement | null,
): void {
  useEffect(() => {
    if (!attiva) return
    const handleKeyDown = (e: KeyboardEvent): void => {
      const panel = panelRef.current
      if (!panel || gestiti.has(e) || !inCima(panel)) return
      gestiti.add(e)
      if (e.key === 'Escape') onEsc?.()
      else if (e.key === 'Tab') intrappolaTab(e, ambito?.() ?? panel)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
    // Le funzioni leggono da ref e DOM: basta registrarle all'apertura
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attiva])
}
