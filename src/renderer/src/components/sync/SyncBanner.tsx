import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icona from '../ui/Icona'

/**
 * Banner non bloccante per notificare che sono disponibili aggiornamenti remoti.
 * Si mostra su evento `sync:remote-changed`, si nasconde su `sync:reloaded`.
 */
export default function SyncBanner(): React.JSX.Element | null {
  const { t } = useTranslation()
  const [visible, setVisible] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)

  useEffect(() => {
    const unsubChanged = window.api.on('sync:remote-changed', () => {
      setVisible(true)
    })
    const unsubReloaded = window.api.on('sync:reloaded', () => {
      setVisible(false)
      setIsSyncing(false)
    })
    return () => {
      unsubChanged()
      unsubReloaded()
    }
  }, [])

  function handleReload(): void {
    setIsSyncing(true)
    window.api.sync.now().catch(() => {
      setIsSyncing(false)
    })
  }

  if (!visible) return null

  return (
    <div
      role="status"
      aria-live="polite"
      data-banner-basso
      className="fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none"
    >
      <div className="pointer-events-auto mb-4 mx-4 max-w-xl w-full">
        <div className="flex items-center justify-between gap-4 bg-primary-600 text-white text-sm px-4 py-3 rounded-lg shadow-raised">
          <div className="flex items-center gap-4 min-w-0">
            <Icona nome="refresh" />
            <span className="truncate">{t('sync.banner_aggiornato')}</span>
          </div>
          <button
            type="button"
            onClick={handleReload}
            disabled={isSyncing}
            className="shrink-0 h-10 bg-white text-primary-700 font-medium text-sm px-4 rounded-lg hover:bg-primary-50 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-colors"
          >
            {isSyncing ? t('sync.sincronizzazione_in_corso') : t('sync.banner_ricarica')}
          </button>
        </div>
      </div>
    </div>
  )
}
