import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import PallinoColore from './PallinoColore'
import { selectBase, selectClass } from './form-classes'
import Icona from './Icona'

export interface OpzioneTendina {
  value: string
  label: string
  /** Colore del pallino accanto all'etichetta (es. il colore di un tipo di abbonamento). */
  colore?: string | null
  /** Richiama onChange anche se è già la scelta (es. una voce che apre una finestra). */
  ripetibile?: boolean
  /** data-testid della voce, al posto di quello generico. */
  testId?: string
}

interface TendinaProps {
  value: string
  onChange: (value: string) => void
  opzioni: OpzioneTendina[]
  id?: string
  disabled?: boolean
  /** Etichetta dentro il campo chiuso («Etichetta: valore»), che diventa largo quanto il contenuto. */
  etichettaInterna?: string
  /** L'elenco (largo almeno 208 px) si allinea al bordo destro del campo. */
  allineaDestra?: boolean
  /** Aspetto del campo chiuso: di default quello delle select del form (`selectClass`). */
  className?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  'aria-required'?: boolean
  'data-testid'?: string
}

/** Passo tra le voci dell'elenco (40 px più 8 di distanza), usato per stimare lo spazio necessario. */
const ALTEZZA_VOCE = 48
const ALTEZZA_MASSIMA = 320
const PAUSA_RICERCA_MS = 700

interface Posizione {
  top?: number
  bottom?: number
  left?: number
  right?: number
  minWidth: number
}

/**
 * Menu a tendina al posto della <select> nativa: l'elenco nativo di Electron non accetta spaziature
 * (righe di circa 17px, voci «strette e appiccicate») né contenuti come il pallino colorato.
 *
 * Segue lo schema ARIA «select-only combobox»: il focus resta sul pulsante, le voci si scorrono con
 * frecce, Home/Fine e digitando l'iniziale; Invio o Spazio scelgono, Esc chiude senza cambiare.
 * L'elenco è disegnato fuori dai contenitori (non viene tagliato da riquadri e finestre modali) e si
 * apre sopra il campo se sotto non c'è spazio.
 */
export default function Tendina({
  value,
  onChange,
  opzioni,
  id,
  disabled,
  etichettaInterna,
  allineaDestra = false,
  className = etichettaInterna ? selectBase : selectClass,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  'aria-required': ariaRequired,
  'data-testid': dataTestId,
}: TendinaProps): React.JSX.Element {
  const listaId = useId()
  const etichettaId = `${listaId}-etichetta`
  const [aperta, setAperta] = useState(false)
  const [attiva, setAttiva] = useState(0)
  const [posizione, setPosizione] = useState<Posizione | null>(null)
  const pulsante = useRef<HTMLButtonElement>(null)
  const lista = useRef<HTMLUListElement>(null)
  const ricerca = useRef({ testo: '', ultimo: 0 })

  const indiceScelto = opzioni.findIndex((o) => o.value === value)
  const scelta = indiceScelto >= 0 ? opzioni[indiceScelto] : undefined
  const idVoce = (i: number): string => `${listaId}-voce-${i}`

  function apri(): void {
    if (disabled || opzioni.length === 0) return
    setAttiva(Math.max(indiceScelto, 0))
    setAperta(true)
  }

  function scegli(i: number): void {
    const o = opzioni[i]
    setAperta(false)
    if (o && (o.value !== value || o.ripetibile)) onChange(o.value)
  }

  /** Prima voce (dopo `da`) la cui etichetta inizia con quanto digitato di recente. */
  function cercaPerTesto(carattere: string, da: number): number {
    const adesso = Date.now()
    const r = ricerca.current
    r.testo = adesso - r.ultimo > PAUSA_RICERCA_MS ? carattere : r.testo + carattere
    r.ultimo = adesso
    const cercato = r.testo.toLocaleLowerCase()
    // Con una sola lettera si passa alla voce successiva che la usa; con più lettere si resta se coincide
    const inizio = r.testo.length === 1 ? da + 1 : da
    for (let k = 0; k < opzioni.length; k++) {
      const i = (inizio + k) % opzioni.length
      if (opzioni[i].label.toLocaleLowerCase().startsWith(cercato)) return i
    }
    return -1
  }

  // Posizione calcolata all'apertura, prima del disegno, per evitare sfarfallii
  useLayoutEffect(() => {
    if (!aperta || !pulsante.current) return
    const r = pulsante.current.getBoundingClientRect()
    const altezza = Math.min(opzioni.length * ALTEZZA_VOCE + 8, ALTEZZA_MASSIMA)
    const sotto = window.innerHeight - r.bottom
    const orizzontale = allineaDestra
      ? { right: document.documentElement.clientWidth - r.right, minWidth: Math.max(r.width, 208) }
      : { left: r.left, minWidth: r.width }
    setPosizione(
      sotto < altezza + 8 && r.top > sotto
        ? { bottom: window.innerHeight - r.top + 4, ...orizzontale }
        : { top: r.bottom + 4, ...orizzontale },
    )
  }, [aperta, opzioni.length, allineaDestra])

  // La voce attiva resta visibile mentre si scorre da tastiera
  useEffect(() => {
    if (!aperta) return
    document.getElementById(idVoce(attiva))?.scrollIntoView?.({ block: 'nearest' })
  }, [aperta, attiva, posizione]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!aperta) return
    function fuori(e: MouseEvent): void {
      const target = e.target as Node
      if (lista.current?.contains(target) || pulsante.current?.contains(target)) return
      setAperta(false)
      // Come la tendina nativa, il clic che la chiude non arriva a ciò che sta sotto
      // (ad esempio lo sfondo di una finestra modale, che altrimenti si chiuderebbe).
      const blocca = (c: MouseEvent): void => {
        c.stopPropagation()
        c.preventDefault()
      }
      document.addEventListener('click', blocca, { capture: true, once: true })
      document.addEventListener(
        'mouseup',
        () => setTimeout(() => document.removeEventListener('click', blocca, { capture: true }), 0),
        { capture: true, once: true },
      )
    }
    // L'elenco è in posizione fissa: se scorre la pagina o cambia la finestra, si chiude
    function sposta(e: Event): void {
      if (e.target instanceof Node && lista.current?.contains(e.target)) return
      setAperta(false)
    }
    function ridimensiona(): void {
      setAperta(false)
    }
    document.addEventListener('mousedown', fuori)
    window.addEventListener('scroll', sposta, true)
    window.addEventListener('resize', ridimensiona)
    return () => {
      document.removeEventListener('mousedown', fuori)
      window.removeEventListener('scroll', sposta, true)
      window.removeEventListener('resize', ridimensiona)
    }
  }, [aperta])

  function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>): void {
    const ultimo = opzioni.length - 1
    const carattere = e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey

    if (!aperta) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        apri()
      } else if (carattere) {
        // Come la select nativa: digitare l'iniziale a tendina chiusa cambia direttamente la scelta
        const i = cercaPerTesto(e.key, indiceScelto)
        if (i >= 0) scegli(i)
      }
      return
    }

    if (e.key === 'Escape') {
      // Chiude solo la tendina, non la finestra modale che la contiene
      e.preventDefault()
      e.stopPropagation()
      setAperta(false)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setAttiva((a) => Math.min(a + 1, ultimo))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setAttiva((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Home' || e.key === 'PageUp') {
      e.preventDefault()
      setAttiva(0)
    } else if (e.key === 'End' || e.key === 'PageDown') {
      e.preventDefault()
      setAttiva(ultimo)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      scegli(attiva)
    } else if (e.key === 'Tab') {
      setAperta(false)
    } else if (carattere) {
      const i = cercaPerTesto(e.key, attiva)
      if (i >= 0) setAttiva(i)
    }
  }

  return (
    <>
      <button
        ref={pulsante}
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={aperta}
        aria-controls={aperta ? listaId : undefined}
        aria-activedescendant={aperta ? idVoce(attiva) : undefined}
        aria-label={ariaLabel}
        aria-labelledby={etichettaInterna && !ariaLabel ? etichettaId : undefined}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        aria-required={ariaRequired}
        disabled={disabled}
        data-testid={dataTestId}
        data-value={value}
        onClick={() => (aperta ? setAperta(false) : apri())}
        onKeyDown={handleKeyDown}
        className={`${className} relative text-left cursor-pointer ${etichettaInterna ? '!inline-flex !w-auto max-w-full items-center gap-1 whitespace-nowrap' : ''}`}
      >
        {etichettaInterna ? (
          <>
            <span data-etichetta className="text-gray-600 dark:text-gray-400">
              <span id={etichettaId}>{etichettaInterna}</span>:
            </span>{' '}
            <PallinoColore colore={scelta?.colore} />
            <span className="truncate font-medium">{scelta?.label}</span>
          </>
        ) : (
          /* Tutte le etichette nella stessa cella: il campo è largo quanto la più lunga, come la select nativa */
          <span className="grid grid-cols-[minmax(0,1fr)]">
            {opzioni.map((o) => (
              <span
                key={o.value}
                aria-hidden={o !== scelta ? true : undefined}
                className={`[grid-area:1/1] flex items-center gap-2 min-w-0 ${o === scelta ? '' : 'invisible'}`}
              >
                <PallinoColore colore={o.colore} />
                <span className="truncate">{o.label}</span>
              </span>
            ))}
            {!scelta && <span className="[grid-area:1/1]">&nbsp;</span>}
          </span>
        )}
        <Icona nome="chevron-down" misura={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400" />
      </button>
      {aperta &&
        posizione &&
        createPortal(
          <ul
            ref={lista}
            id={listaId}
            role="listbox"
            style={{
              position: 'fixed',
              top: posizione.top,
              bottom: posizione.bottom,
              left: posizione.left,
              right: posizione.right,
              minWidth: posizione.minWidth,
              maxHeight: ALTEZZA_MASSIMA,
            }}
            className="z-[60] flex flex-col gap-2 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-surface-raised p-2 shadow-raised text-sm"
          >
            {opzioni.map((o, i) => {
              const selezionata = o === scelta
              return (
                <li
                  key={o.value}
                  id={idVoce(i)}
                  role="option"
                  aria-selected={selezionata}
                  data-testid={o.testId ?? (dataTestId ? `${dataTestId}-opzione` : undefined)}
                  data-value={o.value}
                  // mousedown non deve togliere il focus al campo
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseMove={() => attiva !== i && setAttiva(i)}
                  onClick={() => {
                    scegli(i)
                    pulsante.current?.focus()
                  }}
                  className={[
                    'flex shrink-0 items-center gap-2 min-h-10 px-4 py-2 rounded-lg cursor-pointer select-none whitespace-nowrap',
                    selezionata
                      ? 'font-medium bg-primary-50 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300'
                      : 'text-gray-900 dark:text-gray-100',
                    // La voce su cui si trova la tastiera o il mouse, anche quando è quella scelta
                    i === attiva ? (selezionata ? 'ring-1 ring-inset ring-primary-500' : 'bg-gray-100 dark:bg-gray-700') : '',
                  ].join(' ')}
                >
                  <PallinoColore colore={o.colore} />
                  <span className="flex-1">{o.label}</span>
                  <Icona nome="check" misura={16} className={selezionata ? '' : 'invisible'} />
                </li>
              )
            })}
          </ul>,
          document.body,
        )}
    </>
  )
}
