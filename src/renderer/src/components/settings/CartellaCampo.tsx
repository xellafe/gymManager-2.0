import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '../ui/Button'
import { inputBase, labelClass } from '../ui/form-classes'

/** Impostazioni che contengono una cartella scelta dall'utente. */
export type ChiaveCartella = 'receipt_download_dir' | 'backup_dir'

interface Props {
  chiave: ChiaveCartella
  id: string
  labelKey: string
  placeholderKey: string
  helpKey: string
  className?: string
}

/**
 * Campo «cartella» delle Impostazioni (ricevute, backup). La scelta è persistita subito
 * (come la sezione Sicurezza), senza passare dal pulsante «Salva» della pagina:
 * prima si perdeva uscendo dalla pagina senza salvare.
 */
export default function CartellaCampo({
  chiave,
  id,
  labelKey,
  placeholderKey,
  helpKey,
  className = '',
}: Props): React.JSX.Element {
  const { t } = useTranslation()
  const [cartella, setCartella] = useState('')
  const [errore, setErrore] = useState(false)

  useEffect(() => {
    let attivo = true
    window.api.settings
      .get()
      .then((s) => {
        if (attivo) setCartella(s[chiave] ?? '')
      })
      .catch(() => {
        if (attivo) setErrore(true)
      })
    return () => {
      attivo = false
    }
  }, [chiave])

  async function salva(nuova: string): Promise<void> {
    setErrore(false)
    try {
      await window.api.settings.set({ [chiave]: nuova })
      setCartella(nuova)
    } catch {
      setErrore(true)
    }
  }

  async function sfoglia(): Promise<void> {
    const res = await window.api.dialog.showOpenDialog({
      title: t(labelKey),
      properties: ['openDirectory'],
    })
    if (!res.canceled && res.filePaths.length > 0) {
      await salva(res.filePaths[0])
    }
  }

  const helpId = `${id}-help`

  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>
        {t(labelKey)}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="text"
          readOnly
          value={cartella}
          placeholder={t(placeholderKey)}
          aria-describedby={helpId}
          className={`flex-1 ${inputBase} !bg-gray-50 dark:!bg-surface-raised`}
        />
        <Button type="button" onClick={() => { void sfoglia() }}>
          {t('backup.cartella_sfoglia')}
        </Button>
        {cartella.trim().length > 0 && (
          <Button type="button" onClick={() => { void salva('') }}>
            {t('backup.cartella_reset')}
          </Button>
        )}
      </div>
      {/* L'errore prende il posto della spiegazione: niente si sposta */}
      <p
        id={helpId}
        role={errore ? 'alert' : undefined}
        className={`mt-2 text-sm ${errore ? 'text-red-700 dark:text-red-400' : 'text-gray-600 dark:text-gray-400'}`}
      >
        {errore ? t('common.error_generic') : t(helpKey)}
      </p>
    </div>
  )
}
