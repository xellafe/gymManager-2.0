import React, { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Button from './Button'
import Icona from './Icona'
import { FOCUSABLE_SELECTOR, inCima, useTastieraFinestra } from './finestre'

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
function focusIniziale(panel: HTMLElement, opzioni?: FocusOptions): void {
  const marcato = panel.querySelector<HTMLElement>('[data-autofocus]')
  const attivo = document.activeElement
  if (!marcato && attivo !== panel && panel.contains(attivo)) return
  const scelto =
    marcato ??
    panel.querySelector<HTMLElement>(CAMPO_SELECTOR) ??
    Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).find(
      (el) => !el.hasAttribute('data-chiudi'),
    )
  ;(scelto ?? panel).focus(opzioni)
}

/** La domanda «modifiche non salvate», quando è aperta. */
function domandaAperta(panel: HTMLElement | null): HTMLElement | null {
  return panel?.querySelector<HTMLElement>('[role="alertdialog"]') ?? null
}

/**
 * Il focus si è perso (cambio di passo, pulsante disabilitato durante il salvataggio): lo si
 * riporta nella finestra senza far scorrere nulla, per non nascondere l'errore appena comparso.
 * `premuto` è l'ultimo controllo usato: se c'è ancora, si torna lì appena è di nuovo abilitato.
 */
function recuperaFocus(panel: HTMLElement, premuto: HTMLElement | null): void {
  const senzaScorrere = { preventScroll: true }
  const domanda = domandaAperta(panel)
  // Nelle conferme vince il pulsante sicuro, non quello appena premuto
  if (domanda || panel.querySelector('[data-autofocus]') || !premuto || !panel.contains(premuto)) {
    focusIniziale(domanda ?? panel, senzaScorrere)
  } else if (!premuto.matches(':disabled')) {
    premuto.focus(senzaScorrere)
  } else if (document.activeElement !== panel) {
    panel.focus(senzaScorrere)
  }
}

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
  const contenutoRef = useRef<HTMLDivElement>(null)
  /** Ultimo controllo a fuoco nel contenuto (un clic sullo sfondo il focus lo ha già tolto). */
  const ultimoFocus = useRef<HTMLElement | null>(null)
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

  // Escape per chiudere (o per tornare a modificare) + focus-trap sul Tab
  useTastieraFinestra(
    isOpen,
    panelRef,
    () => {
      if (domandaAperta(panelRef.current)) setShowDiscard(false)
      else requestClose.current()
    },
    () => domandaAperta(panelRef.current),
  )

  // Con la domanda aperta ciò che sta sotto è fuori dalla tastiera: un Invio non deve inviare il
  // form. Tornando a modificare il focus riprende da dov'era
  useLayoutEffect(() => {
    if (!showDiscard) return
    const contenuto = contenutoRef.current
    const precedente = ultimoFocus.current
    // `inert` come attributo: React 18 non lo conosce ancora come proprietà
    contenuto?.setAttribute('inert', '')
    domandaAperta(panelRef.current)?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => {
      contenuto?.removeAttribute('inert')
      precedente?.focus({ preventScroll: true })
    }
  }, [showDiscard])

  // Sposta il focus nel dialog all'apertura, lo ripristina alla chiusura
  useEffect(() => {
    const panel = panelRef.current
    if (!isOpen || !panel) return
    if (inCima(panel)) focusIniziale(panel)
    // Cambio di passo: se il controllo a fuoco sparisce, il focus finisce sul body (o resta sul
    // pannello, quando durante il salvataggio era tutto disabilitato)
    const osservatore = new MutationObserver(() => {
      const attivo = document.activeElement
      if ((attivo === document.body || attivo === panel) && inCima(panel)) {
        recuperaFocus(panel, ultimoFocus.current)
      }
    })
    osservatore.observe(panel, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled'],
    })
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
        // Il clic sullo sfondo non toglie il focus al campo
        onMouseDown={(e) => e.preventDefault()}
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
        <div
          ref={contenutoRef}
          className="flex flex-col min-h-0 flex-1"
          onFocus={(e) => {
            ultimoFocus.current = e.target as HTMLElement
          }}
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
        </div>

        {showDiscard && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/40 rounded-lg p-4">
            <div role="alertdialog" aria-modal="true" className="bg-white dark:bg-surface-raised border border-gray-200 dark:border-gray-700 rounded-lg shadow-raised max-w-sm w-full p-6 space-y-4">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">{t('common.modifiche_non_salvate')}</h3>
              <p className="text-sm text-gray-600 dark:text-gray-300">{t('common.scarta_modifiche_msg')}</p>
              <div className="flex justify-end gap-2">
                <Button data-autofocus variant="secondary" onClick={() => setShowDiscard(false)}>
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
