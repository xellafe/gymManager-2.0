import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ImportPreview } from '../../../../types/shared'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import { theadClass, thClass, alertErrorClass } from '../ui/form-classes'

interface ImportClientiDialogProps {
  isOpen: boolean
  onClose: () => void
  onImported: () => void
}

type Step = 'seleziona' | 'anteprima' | 'esito'

export default function ImportClientiDialog({
  isOpen,
  onClose,
  onImported,
}: ImportClientiDialogProps): React.JSX.Element {
  const { t } = useTranslation()

  const [step, setStep] = useState<Step>('seleziona')
  const [filePath, setFilePath] = useState<string>('')
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [report, setReport] = useState<{ importati: number; saltati: number; errori: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [errore, setErrore] = useState<string>('')

  function reset(): void {
    setStep('seleziona')
    setFilePath('')
    setPreview(null)
    setReport(null)
    setBusy(false)
    setErrore('')
  }

  function handleClose(): void {
    reset()
    onClose()
  }

  async function handleScegliFile(): Promise<void> {
    setErrore('')
    const res = await window.api.dialog.showOpenDialog({
      title: t('clienti.import.seleziona_file'),
      filters: [{ name: 'CSV', extensions: ['csv'] }],
      properties: ['openFile'],
    })
    if (res.canceled || res.filePaths.length === 0) return
    const path = res.filePaths[0]
    setFilePath(path)
    setBusy(true)
    try {
      const p = await window.api.clienti.import.analizza(path)
      setPreview(p)
      setStep('anteprima')
    } catch {
      setErrore(t('clienti.import.errore_analisi'))
    } finally {
      setBusy(false)
    }
  }

  async function handleScaricaModello(): Promise<void> {
    setErrore('')
    const res = await window.api.dialog.showSaveDialog({
      title: t('clienti.import.scarica_modello'),
      defaultPath: 'modello-clienti.csv',
      filters: [{ name: 'CSV', extensions: ['csv'] }],
    })
    if (res.canceled || !res.filePath) return
    try {
      await window.api.clienti.import.template(res.filePath)
    } catch {
      setErrore(t('clienti.import.errore_analisi'))
    }
  }

  async function handleConferma(): Promise<void> {
    if (!filePath) return
    setBusy(true)
    setErrore('')
    try {
      const r = await window.api.clienti.import.esegui(filePath)
      setReport(r)
      setStep('esito')
      onImported()
    } catch {
      setErrore(t('clienti.import.errore_import'))
    } finally {
      setBusy(false)
    }
  }

  const scarti = preview?.righe.filter((r) => r.esito !== 'nuovo') ?? []

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={t('clienti.import.titolo')} maxWidth="max-w-2xl">
      <div className="space-y-4">
        {errore && (
          <div className={alertErrorClass} role="alert">
            {errore}
          </div>
        )}

        {step === 'seleziona' && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {t('clienti.import.riepilogo')}
            </p>
            <div className="flex flex-wrap gap-4">
              <Button
                variant="primary"
                disabled={busy}
                onClick={handleScegliFile}
              >
                {busy ? t('clienti.import.analisi_in_corso') : t('clienti.import.seleziona_file')}
              </Button>
              <Button
                variant="secondary"
                onClick={handleScaricaModello}
              >
                {t('clienti.import.scarica_modello')}
              </Button>
            </div>
          </div>
        )}

        {step === 'anteprima' && preview && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Contatore label={t('clienti.import.totali')} valore={preview.totali} />
              <Contatore label={t('clienti.import.nuovi')} valore={preview.nuovi} accent="text-green-600 dark:text-green-400" />
              <Contatore label={t('clienti.import.duplicati')} valore={preview.duplicati} />
              <Contatore label={t('clienti.import.errori')} valore={preview.errori} accent="text-red-600 dark:text-red-400" />
            </div>

            {scarti.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-2">
                  {t('clienti.import.dettaglio_scarti')}
                </h3>
                <div className="max-h-60 overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className={`${theadClass} sticky top-0`}>
                      <tr>
                        <th scope="col" className={thClass}>{t('clienti.import.colonna_riga')}</th>
                        <th scope="col" className={thClass}>{t('clienti.import.colonna_cf')}</th>
                        <th scope="col" className={thClass}>{t('clienti.import.colonna_motivo')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scarti.map((r) => (
                        <tr key={r.riga} className="border-t border-gray-100 dark:border-gray-800">
                          <td className="px-3 py-2 text-gray-700 dark:text-gray-300">{r.riga}</td>
                          <td className="px-3 py-2 text-gray-700 dark:text-gray-300">{r.cf ?? '—'}</td>
                          <td className="px-3 py-2 text-gray-700 dark:text-gray-300">
                            {r.motivo ? t(`clienti.import.motivi.${r.motivo}`, r.motivoParams) : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-4 pt-2">
              <Button
                variant="secondary"
                onClick={handleClose}
              >
                {t('clienti.import.annulla')}
              </Button>
              <Button
                variant="primary"
                disabled={busy || preview.nuovi === 0}
                onClick={handleConferma}
              >
                {preview.nuovi === 0
                  ? t('clienti.import.nessun_nuovo')
                  : busy
                    ? t('clienti.import.import_in_corso')
                    : t('clienti.import.conferma_import', { count: preview.nuovi })}
              </Button>
            </div>
          </div>
        )}

        {step === 'esito' && report && (
          <div className="space-y-4">
            <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
              {t('clienti.import.esito_titolo')}
            </h3>
            <ul className="text-sm text-gray-700 dark:text-gray-300 space-y-1">
              <li>{t('clienti.import.esito_importati', { count: report.importati })}</li>
              <li>{t('clienti.import.esito_saltati', { count: report.saltati })}</li>
              <li>{t('clienti.import.esito_errori', { count: report.errori })}</li>
            </ul>
            <div className="flex justify-end pt-2">
              <Button
                variant="primary"
                onClick={handleClose}
              >
                {t('clienti.import.chiudi')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}

function Contatore({
  label,
  valore,
  accent,
}: {
  label: string
  valore: number
  accent?: string
}): React.JSX.Element {
  return (
    <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-3">
      <div className={`text-2xl font-semibold ${accent ?? 'text-gray-900 dark:text-gray-100'}`}>{valore}</div>
      <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">{label}</div>
    </div>
  )
}
