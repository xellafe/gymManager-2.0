import React, { useEffect, useState } from 'react'
import { inputClass, labelClass } from './form-classes'

interface CampoRicercaProps<T> {
  id: string
  label: string
  /** L'etichetta resta solo per i lettori di schermo (campo in una fila di filtri). */
  etichettaNascosta?: boolean
  value: string
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  risultati: T[]
  chiave: (item: T) => string
  renderRisultato: (item: T) => React.ReactNode
  onSeleziona: (item: T) => void
  /** Messaggio quando la ricerca è conclusa senza risultati; null finché non c'è niente da dire. */
  messaggioVuoto: string | null
}

/**
 * Campo con suggerimenti (combobox ARIA): frecce per scorrere, Invio per scegliere,
 * Esc chiude l'elenco senza chiudere il modale.
 */
export default function CampoRicerca<T>({
  id,
  label,
  etichettaNascosta = false,
  value,
  onChange,
  placeholder,
  disabled,
  risultati,
  chiave,
  renderRisultato,
  onSeleziona,
  messaggioVuoto,
}: CampoRicercaProps<T>): React.JSX.Element {
  const listId = `${id}-lista`
  const [aperto, setAperto] = useState(false)
  const [attivo, setAttivo] = useState(-1)

  useEffect(() => setAttivo(-1), [risultati])

  const mostraElenco = aperto && risultati.length > 0
  const mostraVuoto = aperto && risultati.length === 0 && messaggioVuoto !== null

  function seleziona(item: T): void {
    onSeleziona(item)
    setAperto(false)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>): void {
    if (e.key === 'Escape' && (mostraElenco || mostraVuoto)) {
      e.stopPropagation()
      setAperto(false)
    } else if (e.key === 'ArrowDown' && risultati.length > 0) {
      e.preventDefault()
      setAperto(true)
      setAttivo((i) => (i + 1) % risultati.length)
    } else if (e.key === 'ArrowUp' && risultati.length > 0) {
      e.preventDefault()
      setAperto(true)
      setAttivo((i) => (i <= 0 ? risultati.length - 1 : i - 1))
    } else if (e.key === 'Enter' && mostraElenco && attivo >= 0) {
      e.preventDefault()
      seleziona(risultati[attivo])
    }
  }

  return (
    <div className="relative">
      <label htmlFor={id} className={etichettaNascosta ? 'sr-only' : labelClass}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={mostraElenco}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={mostraElenco && attivo >= 0 ? `${listId}-${attivo}` : undefined}
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => {
          onChange(e.target.value)
          setAperto(true)
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => setAperto(false)}
        className={inputClass}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={label}
        hidden={!mostraElenco}
        className="absolute z-10 mt-1 w-full max-h-56 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-surface-raised shadow-raised p-2"
      >
        {risultati.map((item, i) => (
          <li
            key={chiave(item)}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === attivo}
            // mousedown + preventDefault: sceglie prima che il blur dell'input chiuda l'elenco
            onMouseDown={(e) => {
              e.preventDefault()
              seleziona(item)
            }}
            onMouseEnter={() => setAttivo(i)}
            className={[
              'min-h-10 px-4 py-2 rounded-lg text-sm cursor-pointer text-gray-900 dark:text-gray-100',
              i === attivo ? 'bg-primary-50 dark:bg-primary-900/40' : '',
            ].join(' ')}
          >
            {renderRisultato(item)}
          </li>
        ))}
      </ul>
      {mostraVuoto && (
        <p
          role="status"
          className="absolute z-10 mt-1 w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-surface-raised shadow-raised px-4 py-2 text-sm text-gray-600 dark:text-gray-400"
        >
          {messaggioVuoto}
        </p>
      )}
    </div>
  )
}
