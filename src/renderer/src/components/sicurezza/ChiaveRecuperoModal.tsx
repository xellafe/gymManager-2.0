import React, { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '../ui/Button'
import { useTastieraFinestra } from '../ui/finestre'
import { alertErrorClass, checkboxClass, piedeFinestraClass } from '../ui/form-classes'

interface ChiaveRecuperoModalProps {
  chiave: string
  /** Chiamata solo dopo la conferma "Ho salvato la chiave". */
  onClose: () => void
}

/**
 * Mostra la chiave di recupero una sola volta. Non si chiude con Esc né con clic fuori:
 * solo dopo aver spuntato "Ho salvato la chiave".
 */
export default function ChiaveRecuperoModal({
  chiave,
  onClose
}: ChiaveRecuperoModalProps): React.JSX.Element {
  const { t } = useTranslation()
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const [confermata, setConfermata] = useState(false)
  const [copiata, setCopiata] = useState(false)
  const [esitoSalva, setEsitoSalva] = useState<'ok' | 'errore' | null>(null)
  const [erroreCopia, setErroreCopia] = useState(false)

  useEffect(() => {
    panelRef.current?.focus()
  }, [])

  // La chiave si vede una volta sola: il Tab non deve portare altrove (Esc non chiude)
  useTastieraFinestra(true, panelRef)

  async function copia(): Promise<void> {
    setErroreCopia(false)
    try {
      await navigator.clipboard.writeText(chiave)
      setCopiata(true)
    } catch {
      setCopiata(false)
      setErroreCopia(true)
    }
  }

  async function salvaFile(): Promise<void> {
    setEsitoSalva(null)
    const contenuto = `${chiave}\n${t('sicurezza.file_riga1')}\n${t('sicurezza.file_riga2')}\n`
    try {
      const salvato = await window.api.sicurezza.salvaChiaveTxt(contenuto)
      setEsitoSalva(salvato ? 'ok' : null)
    } catch {
      setEsitoSalva('errore')
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      // Sopra alle altre finestre: quelle sotto lasciano a lei Tab ed Esc (vedi Modal)
      data-finestra="60"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="chiave-recupero-modal"
    >
      <div className="absolute inset-0 bg-[#0B0F19]/50 dark:bg-black/60" aria-hidden="true" />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative w-full max-w-lg rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-surface-raised shadow-raised max-h-[90vh] overflow-y-auto focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
      >
        <div className="px-6 pt-6 pb-2">
          <h2 id={titleId} className="text-lg font-semibold tracking-tight text-gray-900 dark:text-gray-100">
            {t('sicurezza.chiave_titolo')}
          </h2>
        </div>
        <div className="px-6 pt-4 pb-6 space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t('sicurezza.chiave_descrizione')}
          </p>

          <div
            data-testid="chiave-recupero-valore"
            className="rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-4 py-3 text-center font-mono text-lg tracking-wider text-gray-900 dark:text-gray-100 select-all break-all"
          >
            {chiave}
          </div>

          <div className="flex flex-wrap gap-4">
            <Button
              data-testid="chiave-recupero-copia"
              onClick={() => { void copia() }}
            >
              {copiata ? t('sicurezza.chiave_copiata') : t('sicurezza.chiave_copia')}
            </Button>
            <Button
              data-testid="chiave-recupero-salva"
              onClick={() => { void salvaFile() }}
            >
              {t('sicurezza.chiave_salva_file')}
            </Button>
          </div>

          {esitoSalva === 'ok' && (
            <p role="status" className="text-sm text-green-700 dark:text-green-400">
              {t('sicurezza.chiave_file_salvato')}
            </p>
          )}
          {esitoSalva === 'errore' && (
            <div role="alert" className={alertErrorClass}>
              {t('sicurezza.chiave_file_errore')}
            </div>
          )}
          {erroreCopia && (
            <div role="alert" className={alertErrorClass}>
              {t('sicurezza.chiave_copia_errore')}
            </div>
          )}

          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              data-testid="chiave-recupero-conferma"
              checked={confermata}
              onChange={(e) => setConfermata(e.target.checked)}
              className={checkboxClass}
            />
            {t('sicurezza.chiave_conferma')}
          </label>

          <div className={piedeFinestraClass}>
            <Button
              variant="primary"
              data-testid="chiave-recupero-chiudi"
              disabled={!confermata}
              onClick={onClose}
            >
              {t('common.close')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
