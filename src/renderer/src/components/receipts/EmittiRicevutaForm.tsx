import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useModalDirty } from '../ui/Modal'
import type {
  ClienteRow,
  CreaRigaInput,
  CreaRicevutaInput,
  RicevutaConRighe,
  VocePagabile,
} from '../../../../types/shared'
import { calcolaIntestatario, indirizzoIntestatarioCompleto, minoreSenzaTutore } from '../../utils/dominio'
import { apriPdfBase64 } from '../../utils/pdf'
import { numeroRicevuta } from '../../utils/ricevute'
import { formatData, formatValuta } from '../../utils/formato'
import { oggiIso } from '../../utils/date'
import { codiceErrore, parseImporto } from '../../utils/errori'
import Button from '../ui/Button'
import Badge from '../ui/Badge'
import Spinner from '../ui/Spinner'
import { inputClass, labelClass, alertErrorClass, checkboxClass, selectClass, alertSuccessClass, alertWarningClass, aiutoClass, piedeFinestraClass } from '../ui/form-classes'
import Tendina from '../ui/Tendina'
import Icona from '../ui/Icona'

interface EmittiRicevutaFormProps {
  clienteId: number
  cliente: ClienteRow
  onSuccess: (ricevuta: RicevutaConRighe) => void
  onCancel: () => void
  /**
   * Se passato, preseleziona la voce corrispondente, in aggiunta a quelle in corso.
   * Con `sola` è spuntata soltanto lei (emissione dalla riga di quella voce).
   */
  preselect?: { tipo: 'iscrizione' | 'abbonamento'; riferimentoId: number; sola?: boolean }
}

type SubmitState = 'idle' | 'loading' | 'submitting' | 'error'
type StatoPagamento = 'pagato' | 'da_incassare'

interface RigaLibera {
  id: number
  descrizione: string
  prezzo: string
}

/** Codici d'errore del main con un messaggio dedicato (chiave i18n). */
const MESSAGGI_ERRORE: Record<string, string> = {
  TUTORE_RICHIESTO: 'ricevute.form.blocco_tutore_mancante',
  RICEVUTA_SENZA_RIGHE: 'ricevute.form.errore_nessuna_voce',
  CLIENTE_ANONIMIZZATO: 'ricevute.errori.CLIENTE_ANONIMIZZATO',
  CLIENTE_NOT_FOUND: 'ricevute.errori.CLIENTE_NOT_FOUND',
  RIFERIMENTO_NON_VALIDO: 'ricevute.errori.RIFERIMENTO_NON_VALIDO',
}

let rigaLibId = 0

/** Chiave stabile di una voce (l'indice cambierebbe tra i due gruppi). */
function chiaveVoce(v: VocePagabile): string {
  return `${v.tipo}-${v.riferimentoId}`
}

export default function EmittiRicevutaForm({
  clienteId,
  cliente,
  onSuccess,
  onCancel,
  preselect,
}: EmittiRicevutaFormProps): React.JSX.Element {
  const { t } = useTranslation()
  const oggi = oggiIso()

  const [submitState, setSubmitState] = useState<SubmitState>('loading')
  const [erroreInvio, setErroreInvio] = useState('')
  const [vociPagabili, setVociPagabili] = useState<VocePagabile[]>([])
  const [vociSelezionate, setVociSelezionate] = useState<Set<string>>(new Set())
  const [righeLibere, setRigheLibere] = useState<RigaLibera[]>([])
  const [dataEmissione, setDataEmissione] = useState(oggi)
  const [metodoPagamento, setMetodoPagamento] = useState<'contanti' | 'pos' | 'bonifico'>('contanti')
  // Finché l'utente non lo sceglie, lo stato del pagamento segue le voci spuntate
  const [statoPagamentoScelto, setStatoPagamentoScelto] = useState<StatoPagamento | null>(null)
  const [dictPie, setDictPie] = useState('')
  const [datiAttivitaCompleti, setDatiAttivitaCompleti] = useState(true)
  const [validationError, setValidationError] = useState('')
  const [touched, setTouched] = useState(false)

  const aggiungiRigaRef = useRef<HTMLButtonElement>(null)
  const intestatario = calcolaIntestatario(cliente)
  const tutoreMancante = minoreSenzaTutore(cliente)
  const indirizzoOk = indirizzoIntestatarioCompleto(cliente)
  const [ricevutaEmessa, setRicevutaEmessa] = useState<RicevutaConRighe | null>(null)
  const [pdfError, setPdfError] = useState('')
  // A ricevuta emessa non c'è più nulla da scartare
  useModalDirty(touched && !ricevutaEmessa)

  const loadVoci = useCallback(async (): Promise<void> => {
    setSubmitState('loading')
    try {
      const [voci, settings] = await Promise.all([
        window.api.ricevute.vociPagabili(clienteId),
        window.api.settings.get(),
      ])
      setVociPagabili(voci)
      // Spuntate solo le voci non ancora scadute (più quella appena assegnata): una voce
      // vecchia finita per sbaglio su una ricevuta non si può più togliere.
      const oggiCaricamento = oggiIso()
      const inCorso = preselect?.sola ? [] : voci.filter((v) => v.dataFine >= oggiCaricamento)
      const selezione = new Set(inCorso.map(chiaveVoce))
      if (preselect) selezione.add(`${preselect.tipo}-${preselect.riferimentoId}`)
      setVociSelezionate(selezione)
      setDictPie(settings.dicitura_pie ?? '')
      setDatiAttivitaCompleti(Boolean(settings.ragione_sociale?.trim() && settings.codice_fiscale_piva?.trim()))
      setSubmitState('idle')
    } catch {
      setSubmitState('error')
    }
  }, [clienteId, preselect])

  useEffect(() => {
    void loadVoci()
  }, [loadVoci])

  const vociCorrenti = vociPagabili.filter((v) => v.dataFine >= oggi)
  const vociPrecedenti = vociPagabili.filter((v) => v.dataFine < oggi)
  const vociScelte = vociPagabili.filter((v) => vociSelezionate.has(chiaveVoce(v)))

  const statoPagamentoDedotto: StatoPagamento =
    vociScelte.length > 0 && vociScelte.some((v) => v.stato_pagamento === 'da_incassare')
      ? 'da_incassare'
      : 'pagato'
  const statoPagamento = statoPagamentoScelto ?? statoPagamentoDedotto

  function toggleVoce(voce: VocePagabile): void {
    const chiave = chiaveVoce(voce)
    setVociSelezionate((prev) => {
      const next = new Set(prev)
      if (next.has(chiave)) next.delete(chiave)
      else next.add(chiave)
      return next
    })
    setValidationError('')
    setTouched(true)
  }

  function aggiungiRigaLibera(): void {
    setRigheLibere((prev) => [...prev, { id: ++rigaLibId, descrizione: '', prezzo: '' }])
    setTouched(true)
  }

  function rimuoviRigaLibera(id: number): void {
    // Il cestino sta per sparire: il focus resta lì vicino
    aggiungiRigaRef.current?.focus({ preventScroll: true })
    setRigheLibere((prev) => prev.filter((r) => r.id !== id))
    setTouched(true)
  }

  function aggiornaRigaLibera(id: number, campo: 'descrizione' | 'prezzo', valore: string): void {
    setRigheLibere((prev) => prev.map((r) => (r.id === id ? { ...r, [campo]: valore } : r)))
    setValidationError('')
    setTouched(true)
  }

  const totaleVoci = vociScelte.reduce((acc, v) => acc + v.prezzo, 0)
  const totaleLibere = righeLibere.reduce((acc, r) => {
    const p = parseImporto(r.prezzo)
    return acc + (Number.isNaN(p) ? 0 : p)
  }, 0)
  const totale = totaleVoci + totaleLibere

  // Avvisi sulla data (non bloccanti): l'anno decide la serie della numerazione
  const annoData = dataEmissione.slice(0, 4)
  const avvisoAnno = dataEmissione && annoData !== oggi.slice(0, 4)
  const avvisoFutura = dataEmissione > oggi

  function validate(): boolean {
    if (!dataEmissione) {
      setValidationError(t('ricevute.form.data_obbligatoria'))
      return false
    }
    if (vociScelte.length === 0 && righeLibere.length === 0) {
      setValidationError(t('ricevute.form.errore_nessuna_voce'))
      return false
    }
    for (const r of righeLibere) {
      if (!r.descrizione.trim() || Number.isNaN(parseImporto(r.prezzo))) {
        setValidationError(t('ricevute.form.errore_riga_libera'))
        return false
      }
    }
    return true
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    setErroreInvio('')
    if (!validate()) return

    if (tutoreMancante) {
      setValidationError(t('ricevute.form.blocco_tutore_mancante'))
      return
    }
    if (!indirizzoOk) {
      setValidationError(t('ricevute.form.indirizzo_mancante'))
      return
    }

    setSubmitState('submitting')
    try {
      const righeVoci: CreaRigaInput[] = vociScelte.map((v) => ({
        tipo: v.tipo,
        riferimentoId: v.riferimentoId,
        descrizione: v.descrizione,
        dataInizio: v.dataInizio,
        dataFine: v.dataFine,
        prezzo: v.prezzo,
      }))
      const righeLib: CreaRigaInput[] = righeLibere.map((r) => ({
        tipo: 'libera' as const,
        descrizione: r.descrizione.trim(),
        prezzo: parseImporto(r.prezzo),
      }))

      const input: CreaRicevutaInput = {
        clienteId,
        dataEmissione,
        metodo_pagamento: metodoPagamento,
        stato_pagamento: statoPagamento,
        dictPie: dictPie.trim() || undefined,
        righe: [...righeVoci, ...righeLib],
      }

      const ricevuta = await window.api.ricevute.crea(input)
      setRicevutaEmessa(ricevuta)
    } catch (err) {
      const codice = codiceErrore(err)
      setErroreInvio(t(codice && MESSAGGI_ERRORE[codice] ? MESSAGGI_ERRORE[codice] : 'ricevute.form.errore_salvataggio'))
      setSubmitState('error')
    }
  }

  // ── Ricevuta emessa ───────────────────────────────────────────────────────

  if (ricevutaEmessa) {
    const numeroFmt = numeroRicevuta(ricevutaEmessa)
    const handleVisualizza = async (): Promise<void> => {
      setPdfError('')
      try {
        const base64 = await window.api.pdf.genera({ ricevutaId: ricevutaEmessa.id })
        apriPdfBase64(base64)
      } catch (err) {
        setPdfError(
          codiceErrore(err) === 'PDF_TROPPO_GRANDE'
            ? t('ricevute.errori.PDF_TROPPO_GRANDE')
            : t('ricevute.errore_pdf'),
        )
      }
    }
    return (
      <div className="space-y-6">
        <div role="status" aria-live="polite" className={alertSuccessClass}>
          {t('ricevute.form.emessa_ok', { numero: numeroFmt })}
        </div>
        {pdfError && (
          <p role="alert" className={alertErrorClass}>
            {pdfError}
          </p>
        )}
        <div className={piedeFinestraClass}>
          <Button variant="secondary" onClick={() => void handleVisualizza()}>
            {t('ricevute.form.visualizza_pdf')}
          </Button>
          <Button
            variant="primary"
            data-testid="btn-chiudi-ricevuta"
            onClick={() => onSuccess(ricevutaEmessa)}
          >
            {t('ricevute.form.chiudi')}
          </Button>
        </div>
      </div>
    )
  }

  // Finché i dati non ci sono la finestra non ha la «×»: si esce da qui
  const piedeSenzaDati = (
    <div className={piedeFinestraClass}>
      <Button variant="secondary" onClick={onCancel}>
        {t('common.cancel')}
      </Button>
    </div>
  )

  if (submitState === 'loading') {
    return (
      <div className="space-y-6">
        <Spinner className="justify-center py-10" />
        {piedeSenzaDati}
      </div>
    )
  }

  // Errore al caricamento iniziale (prima del primo fetch riuscito)
  if (submitState === 'error' && !erroreInvio) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col items-center justify-center py-10 gap-4">
          <p className="text-sm text-red-700 dark:text-red-400" role="alert">{t('ricevute.errore_caricamento')}</p>
          <Button variant="secondary" onClick={() => void loadVoci()}>
            {t('common.riprova')}
          </Button>
        </div>
        {piedeSenzaDati}
      </div>
    )
  }

  const inInvio = submitState === 'submitting'

  function rigaVoce(voce: VocePagabile): React.JSX.Element {
    return (
      <label
        key={chiaveVoce(voce)}
        className="flex items-start gap-4 px-4 py-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors"
      >
        <input
          data-testid={voce.tipo === 'iscrizione' ? 'check-voce-iscrizione' : 'check-voce-abbonamento'}
          type="checkbox"
          checked={vociSelezionate.has(chiaveVoce(voce))}
          onChange={() => toggleVoce(voce)}
          disabled={inInvio}
          className={`mt-1 ${checkboxClass}`}
        />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-medium text-gray-900 dark:text-gray-100">{voce.descrizione}</span>
          <span className="block text-sm text-gray-600 dark:text-gray-400 mt-1 tabular-nums">
            {formatData(voce.dataInizio)} → {formatData(voce.dataFine)}
          </span>
        </span>
        <span className="shrink-0 flex flex-col items-end gap-1">
          <span className="text-sm font-semibold tabular-nums text-gray-900 dark:text-gray-100">
            {formatValuta(voce.prezzo)}
          </span>
          <Badge variant={voce.stato_pagamento === 'pagato' ? 'success' : 'warning'}>
            {t(`iscrizioni.pagamento.${voce.stato_pagamento}`)}
          </Badge>
        </span>
      </label>
    )
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-6">
      {/* Intestatario */}
      <div className="rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 px-4 py-3 text-sm">
        <span className="text-gray-600 dark:text-gray-300">{t('ricevute.form.intestatario')}: </span>
        <span className="font-medium text-gray-900 dark:text-gray-100">
          {intestatario.nome} {intestatario.cognome}
        </span>
        {intestatario.isTutore && intestatario.assistitoCf && (
          <span className="block text-sm text-gray-600 dark:text-gray-400">
            {t('ricevute.form.tutore_di', { cf: intestatario.assistitoCf })}
          </span>
        )}
        {tutoreMancante ? (
          <p role="alert" className="mt-1 text-sm text-amber-800 dark:text-amber-300">
            {t('ricevute.form.blocco_tutore_mancante')}
          </p>
        ) : !indirizzoOk ? (
          <p role="alert" className="mt-1 text-sm text-amber-800 dark:text-amber-300">
            {t('ricevute.form.indirizzo_mancante')}
          </p>
        ) : null}
      </div>

      {!datiAttivitaCompleti && (
        <p role="note" className={alertWarningClass} data-testid="avviso-dati-attivita">
          {t('ricevute.form.dati_attivita_mancanti')}
        </p>
      )}

      {/* Voci senza ricevuta: prima quelle in corso, poi le già scadute (non spuntate) */}
      <div>
        <p className={labelClass}>{t('ricevute.form.voci_pagabili')}</p>
        {vociPagabili.length === 0 ? (
          <p className="text-sm text-gray-600 dark:text-gray-300">{t('ricevute.form.nessuna_voce')}</p>
        ) : (
          <div className="space-y-4">
            {vociCorrenti.length > 0 && (
              <div className="rounded-lg border border-gray-200 dark:border-gray-700 divide-y divide-gray-200 dark:divide-gray-700">
                {vociCorrenti.map(rigaVoce)}
              </div>
            )}
            {vociPrecedenti.length > 0 && (
              <div>
                <p className="mb-1 text-sm font-medium text-gray-600 dark:text-gray-300">
                  {t('ricevute.form.voci_precedenti')}
                </p>
                <div className="rounded-lg border border-gray-200 dark:border-gray-700 divide-y divide-gray-200 dark:divide-gray-700">
                  {vociPrecedenti.map(rigaVoce)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Righe libere */}
      <div className="space-y-2">
        {righeLibere.map((riga) => (
          <div
            key={riga.id}
            className="flex gap-2 items-start rounded-lg border border-gray-200 dark:border-gray-700 p-4 bg-gray-50 dark:bg-gray-800/30"
          >
            <div className="flex-1">
              <input
                type="text"
                value={riga.descrizione}
                onChange={(e) => aggiornaRigaLibera(riga.id, 'descrizione', e.target.value)}
                placeholder={t('ricevute.form.descrizione_libera')}
                aria-label={t('ricevute.form.descrizione_libera')}
                disabled={inInvio}
                className={inputClass}
              />
            </div>
            <div className="w-32 shrink-0">
              <input
                type="text"
                inputMode="decimal"
                value={riga.prezzo}
                onChange={(e) => aggiornaRigaLibera(riga.id, 'prezzo', e.target.value)}
                placeholder={t('ricevute.form.prezzo_libero')}
                aria-label={t('ricevute.form.prezzo_libero')}
                disabled={inInvio}
                className={`${inputClass} text-right tabular-nums`}
              />
            </div>
            <Button
              type="button"
              variant="dangerGhost"
              size="sm"
              onClick={() => rimuoviRigaLibera(riga.id)}
              disabled={inInvio}
              aria-label={t('common.delete')}
            >
              <Icona nome="x" />
            </Button>
          </div>
        ))}
        <Button ref={aggiungiRigaRef} type="button" variant="ghost" onClick={aggiungiRigaLibera} disabled={inInvio}>
          <Icona nome="plus" />
          {t('ricevute.form.riga_libera')}
        </Button>
      </div>

      {/* Data e metodo */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="ricevuta-data">
            {t('ricevute.form.data_emissione')}
            <span aria-hidden="true" className="text-red-700 dark:text-red-400 ml-1">*</span>
          </label>
          <input
            id="ricevuta-data"
            data-testid="campo-data-emissione"
            type="date"
            required
            value={dataEmissione}
            onChange={(e) => { setDataEmissione(e.target.value); setTouched(true); setValidationError('') }}
            disabled={inInvio}
            aria-describedby={avvisoAnno || avvisoFutura ? 'ricevuta-data-avviso' : undefined}
            className={inputClass}
          />
          {(avvisoAnno || avvisoFutura) && (
            <p id="ricevuta-data-avviso" className="mt-1 text-sm text-amber-800 dark:text-amber-300">
              {avvisoAnno ? t('ricevute.form.avviso_anno', { anno: annoData }) : null}
              {avvisoAnno && avvisoFutura ? ' ' : null}
              {avvisoFutura ? t('ricevute.form.avviso_futura') : null}
            </p>
          )}
        </div>
        <div>
          <label className={labelClass} htmlFor="ricevuta-metodo">
            {t('ricevute.form.metodo_pagamento')}
          </label>
          <Tendina
            id="ricevuta-metodo"
            data-testid="select-metodo-pagamento"
            value={metodoPagamento}
            onChange={(v) => { setMetodoPagamento(v as 'contanti' | 'pos' | 'bonifico'); setTouched(true) }}
            disabled={inInvio}
            className={selectClass}
            opzioni={[
              { value: 'contanti', label: t('iscrizioni.metodo.contanti') },
              { value: 'pos', label: t('iscrizioni.metodo.pos') },
              { value: 'bonifico', label: t('iscrizioni.metodo.bonifico') },
            ]}
          />
        </div>
      </div>

      {/* Stato del pagamento */}
      <div>
        <label className={labelClass} htmlFor="ricevuta-stato-pag">
          {t('ricevute.form.stato_pagamento')}
        </label>
        <Tendina
          id="ricevuta-stato-pag"
          value={statoPagamento}
          onChange={(v) => { setStatoPagamentoScelto(v as StatoPagamento); setTouched(true) }}
          disabled={inInvio}
          aria-describedby="ricevuta-stato-pag-aiuto"
          className={selectClass}
          opzioni={[
            { value: 'pagato', label: t('iscrizioni.pagamento.pagato') },
            { value: 'da_incassare', label: t('iscrizioni.pagamento.da_incassare') },
          ]}
        />
        <p id="ricevuta-stato-pag-aiuto" className={aiutoClass}>
          {t('ricevute.form.stato_pagamento_aiuto')}
        </p>
      </div>

      {/* Dicitura a piè: si cambia di rado, resta chiusa */}
      <details className="group">
        <summary className="cursor-pointer text-sm font-medium text-primary-700 dark:text-primary-400 hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
          {t('ricevute.form.dicitura_modifica')}
        </summary>
        <div className="mt-2">
          <label className="sr-only" htmlFor="ricevuta-pie">
            {t('ricevute.form.dicitura_pie')}
          </label>
          <textarea
            id="ricevuta-pie"
            value={dictPie}
            onChange={(e) => { setDictPie(e.target.value); setTouched(true) }}
            disabled={inInvio}
            rows={3}
            className={`${inputClass} resize-y`}
          />
        </div>
      </details>

      {/* Errori */}
      {erroreInvio && (
        <div role="alert" className={alertErrorClass}>
          {erroreInvio}
        </div>
      )}
      {validationError && (
        <div role="alert" className={alertErrorClass}>
          {validationError}
        </div>
      )}

      {/* Totale e conferma */}
      <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{t('ricevute.form.totale')}</span>
        <span className="text-lg font-semibold tabular-nums text-gray-900 dark:text-gray-100">{formatValuta(totale)}</span>
      </div>

      <div className={piedeFinestraClass}>
        <Button type="button" variant="secondary" onClick={onCancel} disabled={inInvio}>
          {t('ricevute.form.chiudi_senza')}
        </Button>
        <Button
          data-testid="btn-emetti-ricevuta"
          type="submit"
          variant="primary"
          disabled={inInvio || tutoreMancante || !indirizzoOk}
        >
          {inInvio ? t('common.loading') : t('ricevute.form.emetti_importo', { importo: formatValuta(totale) })}
        </Button>
      </div>
    </form>
  )
}
