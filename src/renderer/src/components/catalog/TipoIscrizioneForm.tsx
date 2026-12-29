import React, { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  TipoIscrizioneRow,
  CreateTipoIscrizioneInput,
  UpdateTipoIscrizioneInput,
} from '../../../../types/shared'
import Button from '../ui/Button'
import { inputClass, labelClass, alertErrorClass } from '../ui/form-classes'

interface TipoIscrizioneFormProps {
  /** Se fornito, siamo in modalità modifica */
  initialData?: TipoIscrizioneRow
  onSuccess: (tipo: TipoIscrizioneRow) => void
  onCancel: () => void
}

type SubmitState = 'idle' | 'submitting' | 'error'

export default function TipoIscrizioneForm({
  initialData,
  onSuccess,
  onCancel,
}: TipoIscrizioneFormProps): React.JSX.Element {
  const { t } = useTranslation()
  const isEdit = initialData !== undefined

  const nomeErrId = useId()
  const durataErrId = useId()
  const prezzoErrId = useId()

  const [nome, setNome] = useState(initialData?.nome ?? '')
  const [descrizione, setDescrizione] = useState(initialData?.descrizione ?? '')
  const [durataMesi, setDurataMesi] = useState<string>(
    initialData ? String(initialData.durata_mesi) : '1',
  )
  const [prezzoDefault, setPrezzoDefault] = useState<string>(
    initialData ? String(initialData.prezzo_default) : '0',
  )

  const [nomeError, setNomeError] = useState('')
  const [durataError, setDurataError] = useState('')
  const [prezzoError, setPrezzoError] = useState('')
  const [submitState, setSubmitState] = useState<SubmitState>('idle')
  const isSubmitting = submitState === 'submitting'

  function validate(): boolean {
    let ok = true
    if (!nome.trim()) {
      setNomeError(t('validazione.obbligatorio'))
      ok = false
    } else {
      setNomeError('')
    }
    const dur = Number(durataMesi)
    if (!durataMesi || isNaN(dur) || dur < 1 || !Number.isInteger(dur)) {
      setDurataError(t('validazione.durata_non_valida'))
      ok = false
    } else {
      setDurataError('')
    }
    const pr = Number(prezzoDefault)
    if (prezzoDefault === '' || isNaN(pr) || pr < 0) {
      setPrezzoError(t('validazione.prezzo_non_valido'))
      ok = false
    } else {
      setPrezzoError('')
    }
    return ok
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!validate()) return
    setSubmitState('submitting')
    try {
      let result: TipoIscrizioneRow
      if (isEdit && initialData) {
        const data: UpdateTipoIscrizioneInput = {
          nome: nome.trim(),
          descrizione: descrizione.trim() || undefined,
          durata_mesi: Number(durataMesi),
          prezzo_default: Number(prezzoDefault),
        }
        result = await window.api.catalogo.tipiIscrizione.update(initialData.id, data)
      } else {
        const data: CreateTipoIscrizioneInput = {
          nome: nome.trim(),
          descrizione: descrizione.trim() || undefined,
          durata_mesi: Number(durataMesi),
          prezzo_default: Number(prezzoDefault),
        }
        result = await window.api.catalogo.tipiIscrizione.create(data)
      }
      setSubmitState('idle')
      onSuccess(result)
    } catch {
      setSubmitState('error')
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {submitState === 'error' && (
        <div role="alert" className={alertErrorClass}>
          {t('catalogo.form.errore_salvataggio')}
        </div>
      )}

      {/* Nome */}
      <div>
        <label className={labelClass} htmlFor="tipo-iscr-nome">
          {t('catalogo.form.nome')}
        </label>
        <input
          id="tipo-iscr-nome"
          type="text"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          disabled={isSubmitting}
          aria-invalid={nomeError ? true : undefined}
          aria-describedby={nomeError ? nomeErrId : undefined}
          className={inputClass}
          autoFocus
        />
        {nomeError && (
          <p id={nomeErrId} role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
            {nomeError}
          </p>
        )}
      </div>

      {/* Descrizione */}
      <div>
        <label className={labelClass} htmlFor="tipo-iscr-desc">
          {t('catalogo.form.descrizione')}
        </label>
        <textarea
          id="tipo-iscr-desc"
          value={descrizione}
          onChange={(e) => setDescrizione(e.target.value)}
          disabled={isSubmitting}
          rows={2}
          className={inputClass}
        />
      </div>

      {/* Durata mesi + Prezzo */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass} htmlFor="tipo-iscr-durata">
            {t('catalogo.form.durata_mesi')}
          </label>
          <input
            id="tipo-iscr-durata"
            type="number"
            min={1}
            step={1}
            value={durataMesi}
            onChange={(e) => setDurataMesi(e.target.value)}
            disabled={isSubmitting}
            aria-invalid={durataError ? true : undefined}
            aria-describedby={durataError ? durataErrId : undefined}
            className={inputClass}
          />
          {durataError && (
            <p id={durataErrId} role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
              {durataError}
            </p>
          )}
        </div>
        <div>
          <label className={labelClass} htmlFor="tipo-iscr-prezzo">
            {t('catalogo.form.prezzo_default')}
          </label>
          <input
            id="tipo-iscr-prezzo"
            type="number"
            min={0}
            step={0.01}
            value={prezzoDefault}
            onChange={(e) => setPrezzoDefault(e.target.value)}
            disabled={isSubmitting}
            aria-invalid={prezzoError ? true : undefined}
            aria-describedby={prezzoError ? prezzoErrId : undefined}
            className={inputClass}
          />
          {prezzoError && (
            <p id={prezzoErrId} role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
              {prezzoError}
            </p>
          )}
        </div>
      </div>

      {/* Azioni */}
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" onClick={onCancel} disabled={isSubmitting}>
          {t('catalogo.form.annulla')}
        </Button>
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting ? t('common.loading') : t('catalogo.form.salva')}
        </Button>
      </div>
    </form>
  )
}
