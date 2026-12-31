import React, { createContext, useContext, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Button from './Button'
import Icona from './Icona'

interface ModalDirtyContextValue {
  setDirty: (dirty: boolean) => void
}
const ModalDirtyContext = createContext<ModalDirtyContextValue | null>(null)

/** Da chiamare dentro un form renderizzato in un Modal per abilitare la conferma di scarto su chiusura. */
export function useModalDirty(dirty: boolean): void {
  const ctx = useContext(ModalDirtyContext)
  useEffect(() => {
    ctx?.setDirty(dirty)
    return () => ctx?.setDirty(false)
  }, [ctx, dirty])
}

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  /** Larghezza massima del modale, default 'max-w-lg' */
  maxWidth?: string
  /** id dell'elemento che descrive il dialog (associato come aria-describedby) */
  describedById?: string
  /** Dirty controllato dal parent: se true, la chiusura chiede conferma di scarto. */
  isDirty?: boolean
  /** Senza la «×»: per le finestre che hanno già «Annulla» o «Chiudi» in fondo. */
  senzaPulsanteChiudi?: boolean
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/** Campi da cui far partire il focus (le tendine sono pulsanti con ruolo combobox). */
const CAMPO_SELECTOR = [
  'input:not([type="hidden"]):not([disabled]):not([readonly])',
  'textarea:not([disabled]):not([readonly])',
  'select:not([disabled])',
  '[role="combobox"]:not([disabled])',
].join(',')

/**
 * Dove va il focus all'apertura: l'elemento marcato `data-autofocus` (il pulsante sicuro delle
 * conferme distruttive), quello che React ha già messo a fuoco con `autoFocus`, il primo campo,
 * infine il primo pulsante che non è la «×».
 */
function focusIniziale(panel: HTMLElement): void {
  const marcato = panel.querySelector<HTMLElement>('[data-autofocus]')
  if (!marcato && panel.contains(document.activeElement)) return
  const scelto =
    marcato ??
    panel.querySelector<HTMLElement>(CAMPO_SELECTOR) ??
    Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).find(
      (el) => !el.hasAttribute('data-chiudi'),
    )
  ;(scelto ?? panel).focus()
}

/**
 * La finestra che sta sopra alle altre: `data-finestra` più alto (lo z-index), a parità l'ultima
 * nel documento. Solo lei gestisce tastiera e focus. Il marcatore va su ogni finestra, anche su
 * quelle che non usano questo componente.
 */
function inCima(panel: HTMLElement): boolean {
  let cima: HTMLElement | null = null
  for (const f of document.querySelectorAll<HTMLElement>('[data-finestra]')) {
    if (!cima || Number(f.dataset.finestra) >= Number(cima.dataset.finestra)) cima = f
  }
  return cima === panel.closest('[data-finestra]')
}

/** Tasti già gestiti: chiusa la finestra in cima, quella sotto non deve reagire allo stesso Esc. */
const gestiti = new WeakSet<KeyboardEvent>()

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
  describedById,
  isDirty = false,
  senzaPulsanteChiudi = false,
}: ModalProps): React.JSX.Element | null {
  const { t } = useTranslation()
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const previouslyFocused = useRef<HTMLElement | null>(null)
  // Si legge durante il render: dopo, un `autoFocus` dentro la finestra l'ha già spostato
  const eraAperto = useRef(false)
  if (isOpen && !eraAperto.current) previouslyFocused.current = document.activeElement as HTMLElement | null
  eraAperto.current = isOpen

  const [childDirty, setChildDirty] = useState(false)
  const [showDiscard, setShowDiscard] = useState(false)

  const requestClose = useRef<() => void>(() => {})
  requestClose.current = () => {
    if (isDirty || childDirty) setShowDiscard(true)
    else onClose()
  }

  // Escape per chiudere + focus-trap sul Tab
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent): void => {
      const panel = panelRef.current
      if (!panel || gestiti.has(e) || !inCima(panel)) return
      gestiti.add(e)
      if (e.key === 'Escape') {
        requestClose.current()
        return
      }
      if (e.key !== 'Tab') return
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement)
      if (focusables.length === 0) {
        e.preventDefault()
        panel.focus()
        return
      }
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement as HTMLElement | null
      // Fuori dal pannello o sul pannello (es. il pulsante premuto è sparito): si rientra
      const fuori = active === panel || !panel.contains(active)
      if (e.shiftKey && (active === first || fuori)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (active === last || fuori)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  // Sposta il focus nel dialog all'apertura, lo ripristina alla chiusura
  useEffect(() => {
    const panel = panelRef.current
    if (!isOpen || !panel) return
    if (inCima(panel)) focusIniziale(panel)
    // Cambio di passo: se il controllo a fuoco sparisce, il focus finisce sul body (o resta sul
    // pannello, quando durante il salvataggio era tutto disabilitato)
    const osservatore = new MutationObserver(() => {
      const attivo = document.activeElement
      if ((attivo === document.body || attivo === panel) && inCima(panel)) focusIniziale(panel)
    })
    osservatore.observe(panel, { childList: true, subtree: true })
    return () => {
      osservatore.disconnect()
      previouslyFocused.current?.focus?.()
    }
  }, [isOpen])

  // Blocca scroll quando il modale è aperto; resetta dirty/discard alla chiusura
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
      setShowDiscard(false)
      setChildDirty(false)
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div
      // !m-0: dentro un contenitore space-y il margine abbasserebbe la finestra e il suo sfondo
      className="fixed inset-0 z-50 !m-0 flex items-center justify-center p-4"
      data-finestra="50"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={describedById}
    >
      {/* Overlay */}
      <div
        className="absolute inset-0 bg-[#0B0F19]/50 dark:bg-black/60"
        onClick={() => requestClose.current()}
        aria-hidden="true"
      />

      {/* Contenuto */}
      <div
        ref={panelRef}
        tabIndex={-1}
        className={[
          'relative w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-surface-raised shadow-raised',
          'flex flex-col max-h-[90vh] focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0',
          maxWidth,
        ].join(' ')}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-4 px-6 pb-2 shrink-0 ${senzaPulsanteChiudi ? 'pt-6' : 'pt-4'}`}
        >
          <h2
            id={titleId}
            className="text-lg font-semibold tracking-tight text-gray-900 dark:text-gray-100"
          >
            {title}
          </h2>
          {!senzaPulsanteChiudi && (
            <button
              type="button"
              data-chiudi
              onClick={() => requestClose.current()}
              aria-label={t('common.close')}
              className="shrink-0 flex items-center justify-center w-10 h-10 -mr-2 rounded-lg text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <Icona nome="x" />
            </button>
          )}
        </div>

        {/* Corpo scrollabile */}
        <div className="overflow-y-auto flex-1 px-6 pt-4 pb-6">
          <ModalDirtyContext.Provider value={{ setDirty: setChildDirty }}>
            {children}
          </ModalDirtyContext.Provider>
        </div>

        {showDiscard && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/40 rounded-lg p-4">
            <div role="alertdialog" aria-modal="true" className="bg-white dark:bg-surface-raised border border-gray-200 dark:border-gray-700 rounded-lg shadow-raised max-w-sm w-full p-6 space-y-4">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">{t('common.modifiche_non_salvate')}</h3>
              <p className="text-sm text-gray-600 dark:text-gray-300">{t('common.scarta_modifiche_msg')}</p>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setShowDiscard(false)}>
                  {t('common.continua_modifica')}
                </Button>
                <Button variant="dangerSolid" onClick={() => { setShowDiscard(false); onClose() }}>
                  {t('common.scarta')}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
