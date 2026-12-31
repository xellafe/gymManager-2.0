import React, { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  TipoAbbonamentoRow,
  CreateTipoAbbonamentoInput,
  UpdateTipoAbbonamentoInput,
} from '../../../../types/shared'
import Button from '../ui/Button'
import { inputClass, labelClass, alertErrorClass } from '../ui/form-classes'

interface TipoAbbonamentoFormProps {
  /** Se fornito, siamo in modalità modifica */
  initialData?: TipoAbbonamentoRow
  onSuccess: (tipo: TipoAbbonamentoRow) => void
  onCancel: () => void
}

type SubmitState = 'idle' | 'submitting' | 'error'

const COLORI_PREDEFINITI = [
  '#3B82F6', // blue
  '#10B981', // emerald
  '#F59E0B', // amber
  '#EF4444', // red
  '#8B5CF6', // violet
  '#EC4899', // pink
  '#14B8A6', // teal
  '#F97316', // orange
]

export default function TipoAbbonamentoForm({
  initialData,
  onSuccess,
  onCancel,
}: TipoAbbonamentoFormProps): React.JSX.Element {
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
  const [categoria, setCategoria] = useState(initialData?.categoria ?? '')
  const [colore, setColore] = useState(initialData?.colore ?? COLORI_PREDEFINITI[0])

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
      let result: TipoAbbonamentoRow
      if (isEdit && initialData) {
        const data: UpdateTipoAbbonamentoInput = {
          nome: nome.trim(),
          descrizione: descrizione.trim() || undefined,
          durata_mesi: Number(durataMesi),
          prezzo_default: Number(prezzoDefault),
          categoria: categoria.trim() || undefined,
          colore,
        }
        result = await window.api.catalogo.tipiAbbonamento.update(initialData.id, data)
      } else {
        const data: CreateTipoAbbonamentoInput = {
          nome: nome.trim(),
          descrizione: descrizione.trim() || undefined,
          durata_mesi: Number(durataMesi),
          prezzo_default: Number(prezzoDefault),
          categoria: categoria.trim() || undefined,
          colore,
        }
        result = await window.api.catalogo.tipiAbbonamento.create(data)
      }
      setSubmitState('idle')
      onSuccess(result)
    } catch {
      setSubmitState('error')
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {submitState === 'error' && (
        <div role="alert" className={alertErrorClass}>
          {t('catalogo.form.errore_salvataggio')}
        </div>
      )}

      {/* Nome */}
      <div>
        <label className={labelClass} htmlFor="tipo-abb-nome">
          {t('catalogo.form.nome')}
        </label>
        <input
          id="tipo-abb-nome"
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
        <label className={labelClass} htmlFor="tipo-abb-desc">
          {t('catalogo.form.descrizione')}
        </label>
        <textarea
          id="tipo-abb-desc"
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
          <label className={labelClass} htmlFor="tipo-abb-durata">
            {t('catalogo.form.durata_mesi')}
          </label>
          <input
            id="tipo-abb-durata"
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
          <label className={labelClass} htmlFor="tipo-abb-prezzo">
            {t('catalogo.form.prezzo_default')}
          </label>
          <input
            id="tipo-abb-prezzo"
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

      {/* Categoria */}
      <div>
        <label className={labelClass} htmlFor="tipo-abb-categoria">
          {t('catalogo.form.categoria')}
        </label>
        <input
          id="tipo-abb-categoria"
          type="text"
          value={categoria}
          onChange={(e) => setCategoria(e.target.value)}
          disabled={isSubmitting}
          className={inputClass}
        />
      </div>

      {/* Colore — palette predefinita */}
      <div>
        <label className={labelClass}>{t('catalogo.form.colore')}</label>
        <div className="flex flex-wrap gap-2 mt-1">
          {COLORI_PREDEFINITI.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColore(c)}
              disabled={isSubmitting}
              aria-label={c}
              aria-pressed={colore === c}
              className={[
                'w-7 h-7 rounded-full border-2 transition-transform',
                colore === c
                  ? 'border-gray-900 dark:border-white scale-110'
                  : 'border-transparent hover:scale-105',
                'disabled:cursor-not-allowed',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
              ].join(' ')}
              style={{ backgroundColor: c }}
            />
          ))}
          {/* Input colore libero */}
          <input
            type="color"
            value={colore}
            onChange={(e) => setColore(e.target.value)}
            disabled={isSubmitting}
            aria-label={t('catalogo.form.colore')}
            className="w-7 h-7 rounded-full cursor-pointer border border-gray-300 dark:border-gray-600 p-0 disabled:cursor-not-allowed"
          />
        </div>
        <div className="mt-2 flex items-center gap-2">
          <span
            className="inline-block w-4 h-4 rounded-full"
            style={{ backgroundColor: colore }}
            aria-hidden="true"
          />
          <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">{colore}</span>
        </div>
      </div>

      {/* Azioni */}
      <div className="flex justify-end gap-4 pt-2">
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
