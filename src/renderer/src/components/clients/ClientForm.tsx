import React, { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ClienteRow, ComuneInfo, CreateClienteInput, ValidationError } from '../../../../types/shared'
import { isMinorenne, decodeCFBasic } from '../../utils/dominio'
import { useModalDirty } from '../ui/Modal'
import Button from '../ui/Button'
import { inputClass, labelClass, alertErrorClass } from '../ui/form-classes'

interface ClientFormProps {
  mode: 'create' | 'edit'
  initialData?: ClienteRow
  onSuccess: (cliente: ClienteRow) => void
  onCancel: () => void
}

type FormData = {
  numero_tessera: string
  nome: string
  cognome: string
  codice_fiscale: string
  data_nascita: string
  sesso: string
  comune_nascita: string
  via: string
  civico: string
  citta: string
  provincia: string
  cap: string
  email: string
  telefono: string
  note: string
}

type TutoreInfo = {
  nome: string
  cognome: string
  codice_fiscale: string
}

type SubmitState = 'idle' | 'submitting' | 'error'

/** Verifica il formato di base del codice fiscale nel renderer (solo struttura). */
function isFormatoCFValido(cf: string): boolean {
  if (!cf) return false
  const upper = cf.toUpperCase().trim()
  return /^[A-Z]{6}[0-9]{2}[A-Z][0-9]{2}[A-Z][0-9]{3}[A-Z]$/.test(upper)
}

/** Controllo di forma dell'email: qualcosa@dominio.estensione, senza spazi. */
function isEmailValida(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function buildInitialData(initialData?: ClienteRow): FormData {
  return {
    numero_tessera: initialData?.numero_tessera ?? '',
    nome: initialData?.nome ?? '',
    cognome: initialData?.cognome ?? '',
    codice_fiscale: initialData?.codice_fiscale ?? '',
    data_nascita: initialData?.data_nascita ?? '',
    sesso: initialData?.sesso ?? '',
    comune_nascita: initialData?.comune_nascita ?? '',
    via: initialData?.via ?? '',
    civico: initialData?.civico ?? '',
    citta: initialData?.citta ?? '',
    provincia: initialData?.provincia ?? '',
    cap: initialData?.cap ?? '',
    email: initialData?.email ?? '',
    telefono: initialData?.telefono ?? '',
    note: initialData?.note ?? '',
  }
}

const inputErrorClass = 'border-red-400 dark:border-red-500'
const sectionTitleClass = 'text-base font-semibold text-gray-900 dark:text-gray-100'

interface FieldProps {
  label: string
  error?: string
  /** Testo d'aiuto o avviso sotto il campo, letto dagli screen reader insieme al campo. */
  hint?: React.ReactNode
  children: React.ReactNode
  required?: boolean
  className?: string
}

function Field({ label, error, hint, children, required, className = '' }: FieldProps): React.JSX.Element {
  const id = useId()
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined
  const childArray = React.Children.toArray(children)
  const enhanced = childArray.map((child, i) =>
    i === 0 && React.isValidElement(child)
      ? React.cloneElement(child as React.ReactElement<React.HTMLAttributes<HTMLElement>>, {
          id,
          'aria-required': required ? true : undefined,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': describedBy,
        })
      : child,
  )
  return (
    <div className={`flex flex-col ${className}`}>
      <label htmlFor={id} className={labelClass}>
        {label}
        {required && <span aria-hidden="true" className="text-red-500 ml-0.5">*</span>}
      </label>
      {enhanced}
      {hint && (
        <div id={hintId} className="mt-1">
          {hint}
        </div>
      )}
      {error && (
        <p id={errorId} className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

interface CampoRicercaProps<T> {
  id: string
  label: string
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
function CampoRicerca<T>({
  id,
  label,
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
      <label htmlFor={id} className={labelClass}>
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
        className="absolute z-10 mt-1 w-full max-h-56 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-lg py-1"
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
              'px-3 py-2 text-sm cursor-pointer text-gray-900 dark:text-gray-100',
              i === attivo ? 'bg-primary-50 dark:bg-primary-900/30' : '',
            ].join(' ')}
          >
            {renderRisultato(item)}
          </li>
        ))}
      </ul>
      {mostraVuoto && (
        <p
          role="status"
          className="absolute z-10 mt-1 w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-lg px-3 py-2 text-sm text-gray-600 dark:text-gray-400"
        >
          {messaggioVuoto}
        </p>
      )}
    </div>
  )
}

export default function ClientForm({
  mode,
  initialData,
  onSuccess,
  onCancel,
}: ClientFormProps): React.JSX.Element {
  const { t } = useTranslation()
  const formRef = useRef<HTMLFormElement>(null)
  const [formData, setFormData] = useState<FormData>(() => buildInitialData(initialData))
  const [submitState, setSubmitState] = useState<SubmitState>('idle')
  const [apiErrors, setApiErrors] = useState<ValidationError[]>([])
  /** Incrementato a ogni salvataggio respinto: porta il focus sul primo campo con errore. */
  const [erroriMostrati, setErroriMostrati] = useState(0)
  const [cfToccato, setCfToccato] = useState(false)
  const [comuneSuggerimenti, setComuneSuggerimenti] = useState<ComuneInfo[]>([])
  const [comuneCercato, setComuneCercato] = useState<string | null>(null)
  const [codiceComune, setCodiceComune] = useState('')
  const [cfError, setCfError] = useState<string | null>(null)

  // Stato tutore (B7): selezione cliente come tutore via FK
  const [tutoreId, setTutoreId] = useState<number | null>(initialData?.tutore_id ?? null)
  const [tutoreInfo, setTutoreInfo] = useState<TutoreInfo | null>(
    initialData?.tutore_id
      ? {
          nome: initialData.tutore_nome ?? '',
          cognome: initialData.tutore_cognome ?? '',
          codice_fiscale: initialData.tutore_cf ?? '',
        }
      : null,
  )
  const [tutoreQuery, setTutoreQuery] = useState('')
  const [tutoreRisultati, setTutoreRisultati] = useState<ClienteRow[]>([])
  const [tutoreCercato, setTutoreCercato] = useState<string | null>(null)
  const [tutoreAvvisoMinorenne, setTutoreAvvisoMinorenne] = useState(false)

  const isDirty =
    JSON.stringify(formData) !== JSON.stringify(buildInitialData(initialData)) ||
    tutoreId !== (initialData?.tutore_id ?? null)
  useModalDirty(isDirty)

  const minorenneFlag = isMinorenne(formData.data_nascita)
  const isSubmitting = submitState === 'submitting'

  // CF bidirezionale: quando il CF è completo (16 caratteri), precompila data_nascita e sesso
  useEffect(() => {
    const cf = formData.codice_fiscale.toUpperCase().trim()
    if (cf.length !== 16) return
    const decoded = decodeCFBasic(cf)
    if (!decoded) return
    const { sesso, annoNascita, meseNascita, giornoNascita } = decoded
    // Formato YYYY-MM-DD per l'input date
    const mm = String(meseNascita).padStart(2, '0')
    const dd = String(giornoNascita).padStart(2, '0')
    const dataNascita = `${annoNascita}-${mm}-${dd}`
    setFormData((prev) => ({
      ...prev,
      // Precompila solo se i campi sono vuoti (non sovrascrivere la scelta esplicita dell'utente)
      data_nascita: prev.data_nascita || dataNascita,
      sesso: prev.sesso || sesso,
    }))
  }, [formData.codice_fiscale])

  // Reset errori quando cambiano i dati
  useEffect(() => {
    setApiErrors([])
  }, [formData])

  // Dopo un salvataggio respinto, porta il focus sul primo campo segnalato
  useEffect(() => {
    if (erroriMostrati === 0) return
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [erroriMostrati])

  // Ricerca tutore: al cambio query (≥2 caratteri) chiama clienti.list
  useEffect(() => {
    const query = tutoreQuery.trim()
    if (query.length < 2) {
      setTutoreRisultati([])
      setTutoreCercato(null)
      return
    }
    let annullata = false
    void window.api.clienti
      .list({ search: query, stato: 'attivo' })
      // Esclude il cliente corrente in modifica
      .then((risultati) => risultati.filter((c) => c.id !== initialData?.id))
      .catch(() => [])
      .then((risultati) => {
        if (annullata) return
        setTutoreRisultati(risultati)
        setTutoreCercato(query)
      })
    return () => {
      annullata = true
    }
  }, [tutoreQuery, initialData?.id])

  const getFieldError = (field: string): string | undefined =>
    apiErrors.find((e) => e.field === field)?.message

  function mostraErrori(errori: ValidationError[]): void {
    setApiErrors(errori)
    setErroriMostrati((n) => n + 1)
  }

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ): void {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  function handleComuneChange(v: string): void {
    setFormData((prev) => ({ ...prev, comune_nascita: v }))
    setCodiceComune('')
    const query = v.trim()
    if (query.length < 2) {
      setComuneSuggerimenti([])
      setComuneCercato(null)
      return
    }
    void window.api.cf
      .cercaComuni(v)
      .catch(() => [])
      .then((risultati) => {
        setComuneSuggerimenti(risultati)
        setComuneCercato(query)
      })
  }

  /**
   * Codice catastale del comune di nascita: quello scelto dai suggerimenti oppure, per un
   * comune già salvato (modifica), quello del comune con lo stesso nome.
   */
  async function risolviCodiceComune(): Promise<string> {
    if (codiceComune) return codiceComune
    const nome = formData.comune_nascita.trim().toLowerCase()
    if (!nome) return ''
    const risultati = await window.api.cf.cercaComuni(formData.comune_nascita.trim())
    const trovato = risultati.find((c) => c.nome.toLowerCase() === nome)
    if (trovato) setCodiceComune(trovato.codiceCatastale)
    return trovato?.codiceCatastale ?? ''
  }

  async function handleCalcolaCF(): Promise<void> {
    setCfError(null)
    const sesso = formData.sesso === 'M' || formData.sesso === 'F' ? formData.sesso : null
    try {
      const codice = await risolviCodiceComune()
      if (!formData.nome.trim() || !formData.cognome.trim() || !formData.data_nascita || !sesso || !codice) {
        setCfError(t('clienti.form.calcola_cf_dati_mancanti'))
        return
      }
      const cf = await window.api.cf.calcola({
        nome: formData.nome.trim(),
        cognome: formData.cognome.trim(),
        dataNascita: formData.data_nascita,
        sesso,
        codiceComune: codice,
      })
      setFormData((prev) => ({ ...prev, codice_fiscale: cf }))
    } catch {
      setCfError(t('clienti.form.calcola_cf_dati_mancanti'))
    }
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    const erroriLocali: ValidationError[] = []
    if (!formData.nome.trim()) erroriLocali.push({ field: 'nome', message: t('validazione.obbligatorio') })
    if (!formData.cognome.trim()) erroriLocali.push({ field: 'cognome', message: t('validazione.obbligatorio') })
    const cf = formData.codice_fiscale.toUpperCase().trim()
    if (!cf) {
      erroriLocali.push({ field: 'codice_fiscale', message: t('validazione.obbligatorio') })
    } else if (!isFormatoCFValido(cf)) {
      erroriLocali.push({ field: 'codice_fiscale', message: t('clienti.form.cf_formato_invalido') })
    }
    const email = formData.email.trim()
    if (email && !isEmailValida(email)) {
      erroriLocali.push({ field: 'email', message: t('validazione.email_non_valida') })
    }
    if (erroriLocali.length > 0) {
      mostraErrori(erroriLocali)
      return
    }
    setSubmitState('submitting')
    setApiErrors([])

    const input: CreateClienteInput = {
      nome: formData.nome.trim(),
      cognome: formData.cognome.trim(),
      codice_fiscale: cf,
      numero_tessera: formData.numero_tessera.trim() || undefined,
      data_nascita: formData.data_nascita || null,
      sesso: formData.sesso || null,
      comune_nascita: formData.comune_nascita.trim() || null,
      via: formData.via.trim() || null,
      civico: formData.civico.trim() || null,
      citta: formData.citta.trim() || null,
      provincia: formData.provincia.trim() || null,
      cap: formData.cap.trim() || null,
      email: email || null,
      telefono: formData.telefono.trim() || null,
      note: formData.note.trim() || null,
      // B7 Task 5: tutore collegato tramite FK cliente
      tutore_id: tutoreId,
    }

    try {
      let result: ClienteRow
      if (mode === 'create') {
        result = await window.api.clienti.create(input)
      } else {
        if (!initialData) throw new Error('initialData mancante per la modalità edit')
        result = await window.api.clienti.update(initialData.id, input)
      }
      setSubmitState('idle')
      onSuccess(result)
    } catch (err: unknown) {
      // L'API può restituire errori di validazione come array
      const maybeErrors = (err as { errors?: ValidationError[] })?.errors
      if (Array.isArray(maybeErrors) && maybeErrors.length > 0) {
        setSubmitState('idle')
        mostraErrori(maybeErrors)
      } else {
        setSubmitState('error')
      }
    }
  }

  const cfNormalizzato = formData.codice_fiscale.toUpperCase().trim()
  const mostraAvvisoCf =
    !getFieldError('codice_fiscale') &&
    cfNormalizzato.length > 0 &&
    (cfToccato || cfNormalizzato.length === 16) &&
    !isFormatoCFValido(cfNormalizzato)

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-6">
      <p className="text-xs text-gray-500 dark:text-gray-400">{t('common.campi_obbligatori')}</p>
      {/* Errore generico */}
      {submitState === 'error' && (
        <div className={alertErrorClass} role="alert">
          {t('clienti.form.errore_invio')}
        </div>
      )}

      {/* Dati anagrafici: nell'ordine in cui servono per calcolare il codice fiscale */}
      <section className="space-y-4">
        <h3 className={sectionTitleClass}>{t('clienti.form.sezione_anagrafica')}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t('clienti.form.nome')} error={getFieldError('nome')} required>
            <input
              data-testid="campo-nome"
              type="text"
              name="nome"
              value={formData.nome}
              onChange={handleChange}
              disabled={isSubmitting}
              autoComplete="given-name"
              className={[inputClass, getFieldError('nome') ? inputErrorClass : ''].join(' ')}
            />
          </Field>

          <Field label={t('clienti.form.cognome')} error={getFieldError('cognome')} required>
            <input
              data-testid="campo-cognome"
              type="text"
              name="cognome"
              value={formData.cognome}
              onChange={handleChange}
              disabled={isSubmitting}
              autoComplete="family-name"
              className={[inputClass, getFieldError('cognome') ? inputErrorClass : ''].join(' ')}
            />
          </Field>

          <Field label={t('clienti.form.data_nascita')}>
            <input
              data-testid="campo-data-nascita"
              type="date"
              name="data_nascita"
              value={formData.data_nascita}
              onChange={handleChange}
              disabled={isSubmitting}
              className={inputClass}
            />
          </Field>

          <Field label={t('clienti.form.sesso')}>
            <select
              name="sesso"
              value={formData.sesso}
              onChange={handleChange}
              disabled={isSubmitting}
              className={inputClass}
            >
              <option value="">{t('clienti.form.sesso_seleziona')}</option>
              <option value="M">{t('clienti.form.sesso_m')}</option>
              <option value="F">{t('clienti.form.sesso_f')}</option>
            </select>
          </Field>

          <div className="sm:col-span-2">
            <CampoRicerca<ComuneInfo>
              id="comune_nascita"
              label={t('clienti.form.comune_nascita')}
              value={formData.comune_nascita}
              onChange={handleComuneChange}
              placeholder={t('clienti.form.comune_nascita_placeholder')}
              disabled={isSubmitting}
              risultati={comuneSuggerimenti}
              chiave={(c) => `${c.codiceCatastale}-${c.nome}`}
              renderRisultato={(c) => (
                <>
                  {c.nome} <span className="text-xs text-gray-500 dark:text-gray-400">({c.sigla})</span>
                </>
              )}
              onSeleziona={(c) => {
                setFormData((prev) => ({ ...prev, comune_nascita: c.nome }))
                setCodiceComune(c.codiceCatastale)
                setComuneSuggerimenti([])
                setComuneCercato(null)
              }}
              messaggioVuoto={
                comuneCercato !== null && comuneCercato === formData.comune_nascita.trim()
                  ? t('clienti.form.comune_nessun_risultato')
                  : null
              }
            />
          </div>

          <Field
            label={t('clienti.form.cf')}
            error={getFieldError('codice_fiscale')}
            required
            hint={
              (mostraAvvisoCf || cfError) && (
                <p role="alert" className="text-xs text-amber-700 dark:text-amber-400">
                  {mostraAvvisoCf ? t('clienti.form.cf_formato_invalido') : cfError}
                </p>
              )
            }
          >
            <input
              data-testid="campo-codice-fiscale"
              type="text"
              name="codice_fiscale"
              value={formData.codice_fiscale}
              onChange={handleChange}
              onBlur={() => setCfToccato(true)}
              disabled={isSubmitting}
              maxLength={16}
              autoComplete="off"
              spellCheck={false}
              placeholder={t('clienti.form.cf_hint')}
              className={[
                inputClass,
                'uppercase font-mono tracking-wide',
                getFieldError('codice_fiscale') ? inputErrorClass : '',
              ].join(' ')}
            />
            <div className="mt-2">
              <Button size="sm" onClick={() => void handleCalcolaCF()} disabled={isSubmitting}>
                {t('clienti.form.calcola_cf')}
              </Button>
            </div>
          </Field>

          <Field label={t('clienti.form.numero_tessera')}>
            <input
              type="text"
              name="numero_tessera"
              value={formData.numero_tessera}
              onChange={handleChange}
              disabled={isSubmitting}
              className={inputClass}
            />
          </Field>
        </div>
      </section>

      {/* Tutore (solo minorenni) — B7: ricerca/selezione cliente */}
      {minorenneFlag && (
        <section className="space-y-4 pt-6 border-t border-gray-200 dark:border-gray-700">
          <h3 className={sectionTitleClass}>{t('clienti.form.sezione_tutore')}</h3>
          <p className="text-sm text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
            {t('clienti.form.tutore_nota')}
          </p>

          <CampoRicerca<ClienteRow>
            id="tutore-search"
            label={t('clienti.form.tutore_cerca')}
            value={tutoreQuery}
            onChange={setTutoreQuery}
            disabled={isSubmitting}
            risultati={tutoreRisultati}
            chiave={(c) => String(c.id)}
            renderRisultato={(c) => (
              <>
                {c.cognome} {c.nome}{' '}
                <span className="text-xs text-gray-500 dark:text-gray-400">({c.codice_fiscale})</span>
              </>
            )}
            onSeleziona={(c) => {
              setTutoreId(c.id)
              setTutoreInfo({ nome: c.nome, cognome: c.cognome, codice_fiscale: c.codice_fiscale })
              setTutoreQuery('')
              setTutoreRisultati([])
              setTutoreAvvisoMinorenne(isMinorenne(c.data_nascita))
            }}
            messaggioVuoto={
              tutoreCercato !== null && tutoreCercato === tutoreQuery.trim()
                ? t('clienti.form.tutore_nessun_risultato')
                : null
            }
          />

          {/* Tutore selezionato / nessun tutore */}
          {tutoreInfo ? (
            <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-700 text-sm text-primary-800 dark:text-primary-200">
              <span>
                {t('clienti.form.tutore_selezionato', {
                  nome: `${tutoreInfo.cognome} ${tutoreInfo.nome}`,
                  cf: tutoreInfo.codice_fiscale,
                })}
              </span>
              <Button
                size="sm"
                variant="dangerGhost"
                onClick={() => {
                  setTutoreId(null)
                  setTutoreInfo(null)
                  setTutoreAvvisoMinorenne(false)
                }}
                disabled={isSubmitting}
              >
                {t('clienti.form.tutore_rimuovi')}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-gray-600 dark:text-gray-400">{t('clienti.form.tutore_nessuno')}</p>
          )}

          {/* Avviso non bloccante se il tutore selezionato è minorenne */}
          {tutoreAvvisoMinorenne && (
            <p
              role="alert"
              className="text-sm text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2"
            >
              {t('clienti.form.tutore_avviso_minorenne')}
            </p>
          )}
        </section>
      )}

      {/* Contatti e indirizzo */}
      <section className="space-y-4 pt-6 border-t border-gray-200 dark:border-gray-700">
        <div>
          <h3 className={sectionTitleClass}>{t('clienti.form.sezione_contatti')}</h3>
          {/* Per i minori con tutore le ricevute usano l'indirizzo del tutore */}
          {!minorenneFlag && (
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              {t('clienti.dettaglio.indirizzo_per_ricevute')}
            </p>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t('clienti.form.email')} error={getFieldError('email')}>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              disabled={isSubmitting}
              autoComplete="email"
              className={[inputClass, getFieldError('email') ? inputErrorClass : ''].join(' ')}
            />
          </Field>

          <Field label={t('clienti.form.telefono')}>
            <input
              type="tel"
              name="telefono"
              value={formData.telefono}
              onChange={handleChange}
              disabled={isSubmitting}
              autoComplete="tel"
              className={inputClass}
            />
          </Field>

          <div className="sm:col-span-2 grid grid-cols-3 gap-4">
            <Field label={t('clienti.form.via')} className="col-span-2">
              <input
                type="text"
                name="via"
                value={formData.via}
                onChange={handleChange}
                disabled={isSubmitting}
                autoComplete="address-line1"
                className={inputClass}
              />
            </Field>
            <Field label={t('clienti.form.civico')}>
              <input
                type="text"
                name="civico"
                value={formData.civico}
                onChange={handleChange}
                disabled={isSubmitting}
                className={inputClass}
              />
            </Field>
          </div>

          <Field label={t('clienti.form.citta')}>
            <input
              type="text"
              name="citta"
              value={formData.citta}
              onChange={handleChange}
              disabled={isSubmitting}
              autoComplete="address-level2"
              className={inputClass}
            />
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label={t('clienti.form.provincia')}>
              <input
                type="text"
                name="provincia"
                value={formData.provincia}
                onChange={handleChange}
                disabled={isSubmitting}
                maxLength={2}
                autoComplete="address-level1"
                className={[inputClass, 'uppercase'].join(' ')}
              />
            </Field>
            <Field label={t('clienti.form.cap')}>
              <input
                type="text"
                name="cap"
                value={formData.cap}
                onChange={handleChange}
                disabled={isSubmitting}
                maxLength={5}
                inputMode="numeric"
                autoComplete="postal-code"
                className={[inputClass, 'tabular-nums'].join(' ')}
              />
            </Field>
          </div>

          <Field label={t('clienti.form.note')} className="sm:col-span-2">
            <textarea
              name="note"
              value={formData.note}
              onChange={handleChange}
              disabled={isSubmitting}
              rows={3}
              className={[inputClass, 'resize-none'].join(' ')}
            />
          </Field>
        </div>
      </section>

      {/* Pulsanti azione */}
      <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          {t('clienti.form.annulla')}
        </Button>
        <Button data-testid="btn-salva-cliente" type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting ? t('common.loading') : t('clienti.form.salva')}
        </Button>
      </div>
    </form>
  )
}
