import React, { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { IscrizioneClienteRow, TipoIscrizioneRow } from '../../../../types/shared'
import { useModalDirty } from '../ui/Modal'
import { formatData, formatValuta } from '../../utils/formato'
import Button from '../ui/Button'
import { inputClass, labelClass, checkboxClass, alertErrorClass, alertWarningClass, selectClass, erroreCampoClass, piedeFinestraClass } from '../ui/form-classes'
import Tendina from '../ui/Tendina'
import { aggiungiMesiIso, oggiIso } from '../../utils/date'
import { totaleDaIncassare } from '../../utils/dominio'

interface AssegnaIscrizioneFormProps {
  clienteId: number
  tipiDisponibili: TipoIscrizioneRow[]
  iscrizioneAttiva: IscrizioneClienteRow | null
  onSuccess: (iscrizione: IscrizioneClienteRow, emettiRicevuta: boolean) => void
  onCancel: () => void
}

type SubmitState = 'idle' | 'submitting' | 'error'



export default function AssegnaIscrizioneForm({
  clienteId,
  tipiDisponibili,
  iscrizioneAttiva,
  onSuccess,
  onCancel,
}: AssegnaIscrizioneFormProps): React.JSX.Element {
  const { t } = useTranslation()

  const tipoErrId = useId()
  const dataInizioErrId = useId()
  const dataScadenzaErrId = useId()
  const prezzoErrId = useId()

  /** Importo della vecchia iscrizione non ancora pagato: resta dovuto dopo il rinnovo. */
  const sospeso = iscrizioneAttiva ? totaleDaIncassare([iscrizioneAttiva]) : 0

  const tipiAttivi = tipiDisponibili.filter((t) => t.stato === 'attivo')

  const [tipoId, setTipoId] = useState<string>(tipiAttivi.length > 0 ? String(tipiAttivi[0].id) : '')
  const [dataInizio, setDataInizio] = useState(oggiIso())
  const [dataScadenza, setDataScadenza] = useState('')
  const [prezzo, setPrezzo] = useState<string>('')
  const [statoPagamento, setStatoPagamento] = useState<'da_incassare' | 'pagato'>('pagato')
  const [metodoPagamento, setMetodoPagamento] = useState<string>('contanti')

  const [tipoError, setTipoError] = useState('')
  const [dataIniziError, setDataIniziError] = useState('')
  const [dataScadenzaError, setDataScadenzaError] = useState('')
  const [prezzoError, setPrezzoError] = useState('')

  const [submitState, setSubmitState] = useState<SubmitState>('idle')
  const isSubmitting = submitState === 'submitting'
  const [emettiRicevuta, setEmettiRicevuta] = useState(false)
  const [touched, setTouched] = useState(false)
  useModalDirty(touched)

  // Quando cambia il tipo selezionato, aggiorna prezzo e scadenza
  useEffect(() => {
    if (!tipoId) return
    const tipo = tipiAttivi.find((t) => String(t.id) === tipoId)
    if (!tipo) return
    setPrezzo(String(tipo.prezzo_default))
    if (dataInizio) {
      setDataScadenza(aggiungiMesiIso(dataInizio, tipo.durata_mesi))
    }
  }, [tipoId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Quando cambia la data inizio, ricalcola la scadenza
  useEffect(() => {
    if (!dataInizio || !tipoId) return
    const tipo = tipiAttivi.find((t) => String(t.id) === tipoId)
    if (!tipo) return
    setDataScadenza(aggiungiMesiIso(dataInizio, tipo.durata_mesi))
  }, [dataInizio]) // eslint-disable-line react-hooks/exhaustive-deps

  function validate(): boolean {
    let ok = true
    if (!tipoId) { setTipoError(t('validazione.selezione_obbligatoria')); ok = false } else setTipoError('')
    if (!dataInizio) { setDataIniziError(t('validazione.data_obbligatoria')); ok = false } else setDataIniziError('')
    if (!dataScadenza) { setDataScadenzaError(t('validazione.data_obbligatoria')); ok = false } else setDataScadenzaError('')
    const pr = Number(prezzo)
    if (prezzo === '' || isNaN(pr) || pr < 0) { setPrezzoError(t('validazione.prezzo_non_valido')); ok = false } else setPrezzoError('')
    return ok
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!validate()) return
    setSubmitState('submitting')
    try {
      const payload = {
        cliente_id: clienteId,
        tipo_iscrizione_id: Number(tipoId),
        data_inizio: dataInizio,
        data_scadenza: dataScadenza,
        prezzo: Number(prezzo),
        stato_pagamento: statoPagamento,
        metodo_pagamento: statoPagamento === 'pagato' ? metodoPagamento : undefined,
      }
      const result = iscrizioneAttiva
        ? await window.api.iscrizioni.rinnova(iscrizioneAttiva.id, payload)
        : await window.api.iscrizioni.assegna(payload)
      setSubmitState('idle')
      onSuccess(result, emettiRicevuta)
    } catch {
      setSubmitState('error')
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {/* Banner rinnovo */}
      {iscrizioneAttiva && (
        <div
          role="status"
          className={alertWarningClass}
        >
          <p>{t('iscrizioni.form.nota_rinnovo')}</p>
          {sospeso > 0 && (
            <p className="mt-1 font-semibold">
              {t('iscrizioni.form.nota_rinnovo_non_pagata', { importo: formatValuta(sospeso) })}
            </p>
          )}
        </div>
      )}

      {/* Errore generico */}
      {submitState === 'error' && (
        <div role="alert" className={alertErrorClass}>
          {t('iscrizioni.errore_salvataggio')}
        </div>
      )}

      {/* Tipo iscrizione */}
      <div>
        <label className={labelClass} htmlFor="assegna-iscr-tipo">
          {t('iscrizioni.form.tipo')}
        </label>
        <Tendina
          id="assegna-iscr-tipo"
          data-testid="select-tipo-iscrizione"
          value={tipoId}
          onChange={(v) => { setTipoId(v); setTouched(true) }}
          disabled={isSubmitting}
          aria-invalid={tipoError ? true : undefined}
          aria-describedby={tipoError ? tipoErrId : undefined}
          opzioni={[
            { value: '', label: t('iscrizioni.form.tipo_seleziona') },
            ...tipiAttivi.map((tipo) => ({
              value: String(tipo.id),
              label: `${tipo.nome} — ${tipo.durata_mesi} ${tipo.durata_mesi === 1 ? t('common.mese') : t('common.mesi')}`,
            })),
          ]}
        />
        {tipoError && (
          <p id={tipoErrId} role="alert" className={erroreCampoClass}>
            {tipoError}
          </p>
        )}
      </div>

      {/* Date */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass} htmlFor="assegna-iscr-inizio">
            {t('iscrizioni.form.data_inizio')}
          </label>
          <input
            id="assegna-iscr-inizio"
            data-testid="campo-data-inizio-isc"
            type="date"
            value={dataInizio}
            onChange={(e) => { setDataInizio(e.target.value); setTouched(true) }}
            disabled={isSubmitting}
            aria-invalid={dataIniziError ? true : undefined}
            aria-describedby={dataIniziError ? dataInizioErrId : undefined}
            className={inputClass}
          />
          {dataIniziError && (
            <p id={dataInizioErrId} role="alert" className={erroreCampoClass}>
              {dataIniziError}
            </p>
          )}
        </div>
        <div>
          <label className={labelClass} htmlFor="assegna-iscr-scadenza">
            {t('iscrizioni.form.data_scadenza')}
          </label>
          <input
            id="assegna-iscr-scadenza"
            data-testid="campo-data-scadenza-isc"
            type="date"
            value={dataScadenza}
            onChange={(e) => { setDataScadenza(e.target.value); setTouched(true) }}
            disabled={isSubmitting}
            aria-invalid={dataScadenzaError ? true : undefined}
            aria-describedby={dataScadenzaError ? dataScadenzaErrId : undefined}
            className={inputClass}
          />
          {dataScadenzaError && (
            <p id={dataScadenzaErrId} role="alert" className={erroreCampoClass}>
              {dataScadenzaError}
            </p>
          )}
        </div>
      </div>

      {/* Prezzo */}
      <div>
        <label className={labelClass} htmlFor="assegna-iscr-prezzo">
          {t('iscrizioni.form.prezzo')}
        </label>
        <input
          id="assegna-iscr-prezzo"
          type="number"
          min={0}
          step={0.01}
          value={prezzo}
          onChange={(e) => { setPrezzo(e.target.value); setTouched(true) }}
          disabled={isSubmitting}
          aria-invalid={prezzoError ? true : undefined}
          aria-describedby={prezzoError ? prezzoErrId : undefined}
          className={inputClass}
        />
        {prezzoError && (
          <p id={prezzoErrId} role="alert" className={erroreCampoClass}>
            {prezzoError}
          </p>
        )}
      </div>

      {/* Stato pagamento */}
      <div>
        <label className={labelClass} htmlFor="assegna-iscr-stato-pag">
          {t('iscrizioni.form.stato_pagamento')}
        </label>
        <Tendina
          id="assegna-iscr-stato-pag"
          value={statoPagamento}
          onChange={(v) => { setStatoPagamento(v as 'da_incassare' | 'pagato'); setTouched(true) }}
          disabled={isSubmitting}
          className={selectClass}
          opzioni={[
            { value: 'pagato', label: t('iscrizioni.pagamento.pagato') },
            { value: 'da_incassare', label: t('iscrizioni.pagamento.da_incassare') },
          ]}
        />
      </div>

      {/* Metodo pagamento — visibile solo se pagato */}
      {statoPagamento === 'pagato' && (
        <div>
          <label className={labelClass} htmlFor="assegna-iscr-metodo">
            {t('iscrizioni.form.metodo_pagamento')}
          </label>
          <Tendina
            id="assegna-iscr-metodo"
            value={metodoPagamento}
            onChange={(v) => { setMetodoPagamento(v); setTouched(true) }}
            disabled={isSubmitting}
            className={selectClass}
            opzioni={[
              { value: 'contanti', label: t('iscrizioni.metodo.contanti') },
              { value: 'pos', label: t('iscrizioni.metodo.pos') },
              { value: 'bonifico', label: t('iscrizioni.metodo.bonifico') },
            ]}
          />
        </div>
      )}

      {/* Checkbox emetti ricevuta ora (B1) */}
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="assegna-iscr-ricevuta"
          checked={emettiRicevuta}
          onChange={(e) => { setEmettiRicevuta(e.target.checked); setTouched(true) }}
          className={checkboxClass}
        />
        <label htmlFor="assegna-iscr-ricevuta" className="text-sm text-gray-700 dark:text-gray-300">
          {t('iscrizioni.form.emetti_ricevuta')}
        </label>
      </div>

      {/* Mostra scadenza corrente se rinnovo */}
      {iscrizioneAttiva && dataScadenza && (
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {t('iscrizioni.periodo')}: {formatData(dataInizio)} → {formatData(dataScadenza)}
        </p>
      )}

      {/* Azioni */}
      <div className={piedeFinestraClass}>
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          {t('common.cancel')}
        </Button>
        <Button
          data-testid="btn-salva-iscrizione"
          type="submit"
          variant="primary"
          disabled={isSubmitting}
        >
          {isSubmitting ? t('common.loading') : t('common.save')}
        </Button>
      </div>
    </form>
  )
}
