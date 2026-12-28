import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  AbbonamentoClienteRow,
  CertificatoRow,
  ClienteRow,
  IscrizioneClienteRow,
  RicevutaConRighe,
  RicevutaRow,
  TipoAbbonamentoRow,
  TipoIscrizioneRow,
} from '../../../../types/shared'
import { useSettings } from '../../context/SettingsContext'
import {
  isMinorenne,
  formatNomeCliente,
  calcolaEta,
  formatIndirizzo,
  indirizzoIntestatarioCompleto,
  totaleDaIncassare,
} from '../../utils/dominio'
import { formatData, formatValuta } from '../../utils/formato'
import Badge, { type BadgeVariant } from '../ui/Badge'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
import ConfirmDialog from '../ui/ConfirmDialog'
import ClientBadge, { getStatoCert } from './ClientBadge'
import ClientForm from './ClientForm'
import CertificatoForm from '../certificati/CertificatoForm'
import AssegnaIscrizioneForm from '../memberships/AssegnaIscrizioneForm'
import AssegnaAbbonamentoForm from '../memberships/AssegnaAbbonamentoForm'
import EmittiRicevutaForm from '../receipts/EmittiRicevutaForm'

interface ClientDetailProps {
  clienteId: number
  onBack: () => void
  onClienteUpdated: () => void
  /** Apre il dettaglio di un altro cliente (tutore o tutelato). */
  onOpenCliente: (id: number) => void
}

// ── Icone (stroke 1.5, famiglia unica) ───────────────────────────────────────

function Icona({ d, className = 'w-4 h-4' }: { d: string; className?: string }): React.JSX.Element {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  )
}

const ICONA_INDIETRO = 'M15.75 19.5L8.25 12l7.5-7.5'
const ICONA_AVANTI = 'M8.25 4.5l7.5 7.5-7.5 7.5'
const ICONA_GIU = 'M19.5 8.25l-7.5 7.5-7.5-7.5'
const ICONA_AVVISO =
  'M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z'
const ICONA_DOCUMENTO =
  'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z'

// ── Componenti di presentazione ──────────────────────────────────────────────

interface SectionProps {
  title: string
  /** Azioni mostrate a destra nell'intestazione della sezione. */
  actions?: React.ReactNode
  children: React.ReactNode
  /** Il contenuto occupa tutta la larghezza (liste a righe), senza padding interno. */
  flush?: boolean
  'data-testid'?: string
}

function Section({ title, actions, children, flush = false, 'data-testid': dataTestId }: SectionProps): React.JSX.Element {
  return (
    <section
      className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden"
      data-testid={dataTestId}
    >
      <div className="flex items-center justify-between gap-3 px-5 py-3 bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-700">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">{title}</h3>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      <div className={flush ? '' : 'px-5 py-4'}>{children}</div>
    </section>
  )
}

interface InfoRowProps {
  label: string
  value?: string | null
  children?: React.ReactNode
}

/** Coppia etichetta/valore impilata: l'etichetta sopra, il valore sotto. */
function InfoRow({ label, value, children }: InfoRowProps): React.JSX.Element {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100 break-words">{children ?? (value || '—')}</dd>
    </div>
  )
}

function PagamentoBadge({ stato }: { stato: 'pagato' | 'da_incassare' }): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <Badge variant={stato === 'pagato' ? 'success' : 'warning'}>
      {t(`iscrizioni.pagamento.${stato}`)}
    </Badge>
  )
}

function Spinner(): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400 text-sm" role="status" aria-live="polite">
      <div className="w-4 h-4 rounded-full border-2 border-gray-300 border-t-primary-600 animate-spin" aria-hidden="true" />
      {t('common.loading')}
    </div>
  )
}

/** Pulsante testuale per mostrare/nascondere uno storico. */
function StoricoToggle({ aperto, conteggio, onToggle }: { aperto: boolean; conteggio: number; onToggle: () => void }): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={aperto}
      className="inline-flex items-center gap-1 text-sm font-medium text-primary-600 dark:text-primary-400 hover:underline underline-offset-2 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
    >
      <Icona d={ICONA_GIU} className={`w-4 h-4 transition-transform ${aperto ? 'rotate-180' : ''}`} />
      {aperto ? t('iscrizioni.nascondi_storico') : t('iscrizioni.mostra_storico')} ({conteggio})
    </button>
  )
}

/** Menu "Altre azioni" dell'intestazione: contiene le azioni rare o distruttive. */
function AltreAzioniMenu({ onAnonimizza }: { onAnonimizza: () => void }): React.JSX.Element {
  const { t } = useTranslation()
  const [aperto, setAperto] = useState(false)
  const contenitore = useRef<HTMLDivElement>(null)
  const primaVoce = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!aperto) return
    primaVoce.current?.focus()
    function chiudiFuori(e: MouseEvent): void {
      if (contenitore.current && !contenitore.current.contains(e.target as Node)) setAperto(false)
    }
    function chiudiEsc(e: KeyboardEvent): void {
      if (e.key === 'Escape') setAperto(false)
    }
    document.addEventListener('mousedown', chiudiFuori)
    document.addEventListener('keydown', chiudiEsc)
    return () => {
      document.removeEventListener('mousedown', chiudiFuori)
      document.removeEventListener('keydown', chiudiEsc)
    }
  }, [aperto])

  return (
    <div ref={contenitore} className="relative">
      <Button
        variant="secondary"
        onClick={() => setAperto((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={aperto}
        data-testid="btn-altre-azioni"
      >
        {t('clienti.dettaglio.altre_azioni')}
        <Icona d={ICONA_GIU} />
      </Button>
      {aperto && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-2 w-56 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 py-1 shadow-lg shadow-gray-900/10"
        >
          <button
            ref={primaVoce}
            type="button"
            role="menuitem"
            onClick={() => {
              setAperto(false)
              onAnonimizza()
            }}
            className="w-full px-4 py-2 text-left text-sm text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 focus:outline-none focus-visible:bg-red-50 dark:focus-visible:bg-red-900/20"
          >
            {t('clienti.dettaglio.anonimizza')}
          </button>
        </div>
      )}
    </div>
  )
}

const inputDataClass =
  'px-3 py-2 text-sm rounded-lg border w-full border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50'

function badgeStatoIscrizione(stato: string): BadgeVariant {
  return stato === 'attiva' ? 'success' : stato === 'scaduta' ? 'warning' : 'neutral'
}

function badgeStatoAbbonamento(stato: string): BadgeVariant {
  return stato === 'attivo' ? 'success' : stato === 'scaduto' ? 'warning' : 'neutral'
}

export default function ClientDetail({
  clienteId,
  onBack,
  onClienteUpdated,
  onOpenCliente,
}: ClientDetailProps): React.JSX.Element {
  const { t } = useTranslation()
  const { expiryWarningDaysCertificates } = useSettings()

  const [cliente, setCliente] = useState<ClienteRow | null>(null)
  const [certificati, setCertificati] = useState<CertificatoRow[]>([])
  const [tutelati, setTutelati] = useState<ClienteRow[]>([])
  const [isLoadingCliente, setIsLoadingCliente] = useState(true)
  const [loadError, setLoadError] = useState(false)

  /** Errore di un'azione (pagamento, invalida, date, annullamento): mostrato in alto. */
  const [erroreAzione, setErroreAzione] = useState(false)

  const [showEditModal, setShowEditModal] = useState(false)
  const [showCertModal, setShowCertModal] = useState(false)
  const [showAnonDialog, setShowAnonDialog] = useState(false)
  const [isAnonimizzando, setIsAnonimizzando] = useState(false)

  // ── Stato iscrizione ───────────────────────────────────────────────────────
  const [iscrizioneAttiva, setIscrizioneAttiva] = useState<IscrizioneClienteRow | null>(null)
  const [storicoIscrizioni, setStoricoIscrizioni] = useState<IscrizioneClienteRow[]>([])
  const [tipiIscrizione, setTipiIscrizione] = useState<TipoIscrizioneRow[]>([])
  const [isLoadingIscrizione, setIsLoadingIscrizione] = useState(true)
  const [showAssegnaIscrizione, setShowAssegnaIscrizione] = useState(false)
  const [showStoricoIscrizioni, setShowStoricoIscrizioni] = useState(false)
  const [showModificaDateIscrizione, setShowModificaDateIscrizione] = useState(false)
  const [invalidaIscrizioneTarget, setInvalidaIscrizioneTarget] =
    useState<IscrizioneClienteRow | null>(null)
  const [isInvalidandoIscrizione, setIsInvalidandoIscrizione] = useState(false)

  // Date inline per modifica
  const [editDataInizio, setEditDataInizio] = useState('')
  const [editDataScadenza, setEditDataScadenza] = useState('')
  const [isSavingDate, setIsSavingDate] = useState(false)

  // ── Stato abbonamenti ──────────────────────────────────────────────────────
  const [abbonamenti, setAbbonamenti] = useState<AbbonamentoClienteRow[]>([])
  const [tipiAbbonamento, setTipiAbbonamento] = useState<TipoAbbonamentoRow[]>([])
  const [isLoadingAbbonamenti, setIsLoadingAbbonamenti] = useState(true)
  const [showAssegnaAbbonamento, setShowAssegnaAbbonamento] = useState(false)
  const [showStoricoAbbonamenti, setShowStoricoAbbonamenti] = useState(false)
  const [invalidaAbbonamentoTarget, setInvalidaAbbonamentoTarget] =
    useState<AbbonamentoClienteRow | null>(null)
  const [isInvalidandoAbbonamento, setIsInvalidandoAbbonamento] = useState(false)
  const [modificaDateAbbTarget, setModificaDateAbbTarget] =
    useState<AbbonamentoClienteRow | null>(null)
  const [editAbbDataInizio, setEditAbbDataInizio] = useState('')
  const [editAbbDataScadenza, setEditAbbDataScadenza] = useState('')
  const [isSavingDateAbb, setIsSavingDateAbb] = useState(false)

  // ── Stato ricevute ─────────────────────────────────────────────────────────
  const [ricevute, setRicevute] = useState<RicevutaRow[]>([])
  const [isLoadingRicevute, setIsLoadingRicevute] = useState(true)
  const [showEmittiRicevuta, setShowEmittiRicevuta] = useState(false)
  const [ricevutaPreselect, setRicevutaPreselect] = useState<
    { tipo: 'iscrizione' | 'abbonamento'; riferimentoId: number } | undefined
  >(undefined)
  const [annullaRicevutaTarget, setAnnullaRicevutaTarget] = useState<RicevutaRow | null>(null)
  const [isAnnullandoRicevuta, setIsAnnullandoRicevuta] = useState(false)
  const [pdfLoadingId, setPdfLoadingId] = useState<number | null>(null)
  const [pdfErrorId, setPdfErrorId] = useState<number | null>(null)

  const loadCliente = useCallback(async (): Promise<void> => {
    setIsLoadingCliente(true)
    setLoadError(false)
    try {
      const [clienteData, certData, tutelatiData] = await Promise.all([
        window.api.clienti.get(clienteId),
        window.api.certificati.list(clienteId),
        window.api.clienti.tutelati(clienteId),
      ])
      if (!clienteData) {
        setLoadError(true)
        return
      }
      setCliente(clienteData)
      setCertificati(certData)
      setTutelati(tutelatiData)
    } catch {
      setLoadError(true)
    } finally {
      setIsLoadingCliente(false)
    }
  }, [clienteId])

  const loadIscrizione = useCallback(async (): Promise<void> => {
    setIsLoadingIscrizione(true)
    try {
      const [attiva, storico, tipi] = await Promise.all([
        window.api.iscrizioni.getAttiva(clienteId),
        window.api.iscrizioni.list(clienteId),
        window.api.catalogo.tipiIscrizione.list(true),
      ])
      setIscrizioneAttiva(attiva)
      setStoricoIscrizioni(storico)
      setTipiIscrizione(tipi)
    } catch {
      // Silenzioso: la sezione mostrerà uno stato vuoto
    } finally {
      setIsLoadingIscrizione(false)
    }
  }, [clienteId])

  const loadAbbonamenti = useCallback(async (): Promise<void> => {
    setIsLoadingAbbonamenti(true)
    try {
      const [abbs, tipi] = await Promise.all([
        window.api.abbonamenti.list(clienteId),
        window.api.catalogo.tipiAbbonamento.list(true),
      ])
      setAbbonamenti(abbs)
      setTipiAbbonamento(tipi)
    } catch {
      // Silenzioso
    } finally {
      setIsLoadingAbbonamenti(false)
    }
  }, [clienteId])

  const loadRicevute = useCallback(async (): Promise<void> => {
    setIsLoadingRicevute(true)
    try {
      const data = await window.api.ricevute.list({ clienteId })
      setRicevute(data)
    } catch {
      // Silenzioso: la sezione mostrerà uno stato vuoto
    } finally {
      setIsLoadingRicevute(false)
    }
  }, [clienteId])

  useEffect(() => {
    void loadCliente()
  }, [loadCliente])

  useEffect(() => {
    void loadIscrizione()
  }, [loadIscrizione])

  useEffect(() => {
    void loadAbbonamenti()
  }, [loadAbbonamenti])

  useEffect(() => {
    void loadRicevute()
  }, [loadRicevute])

  /** Esegue un'azione e, se fallisce, mostra l'errore invece di ignorarlo. */
  async function eseguiAzione(azione: () => Promise<void>): Promise<void> {
    setErroreAzione(false)
    try {
      await azione()
    } catch {
      setErroreAzione(true)
    }
  }

  function handleTogglePagamentoIscrizione(iscrizione: IscrizioneClienteRow): void {
    const stato = iscrizione.stato_pagamento === 'da_incassare' ? 'pagato' : 'da_incassare'
    void eseguiAzione(async () => {
      await window.api.iscrizioni.setPagamento({ id: iscrizione.id, stato })
      await loadIscrizione()
    })
  }

  function handleTogglePagamentoAbbonamento(abb: AbbonamentoClienteRow): void {
    const stato = abb.stato_pagamento === 'da_incassare' ? 'pagato' : 'da_incassare'
    void eseguiAzione(async () => {
      await window.api.abbonamenti.setPagamento({ id: abb.id, stato })
      await loadAbbonamenti()
    })
  }

  async function handleInvalidaIscrizione(): Promise<void> {
    if (!invalidaIscrizioneTarget) return
    setIsInvalidandoIscrizione(true)
    await eseguiAzione(async () => {
      await window.api.iscrizioni.invalida(invalidaIscrizioneTarget.id)
      await loadIscrizione()
    })
    setInvalidaIscrizioneTarget(null)
    setIsInvalidandoIscrizione(false)
  }

  async function handleSalvaDateIscrizione(): Promise<void> {
    if (!iscrizioneAttiva) return
    setIsSavingDate(true)
    await eseguiAzione(async () => {
      const updated = await window.api.iscrizioni.updateDate(
        iscrizioneAttiva.id,
        editDataInizio,
        editDataScadenza,
      )
      setIscrizioneAttiva(updated)
      setStoricoIscrizioni((prev) => prev.map((i) => (i.id === updated.id ? updated : i)))
      setShowModificaDateIscrizione(false)
    })
    setIsSavingDate(false)
  }

  async function handleInvalidaAbbonamento(): Promise<void> {
    if (!invalidaAbbonamentoTarget) return
    setIsInvalidandoAbbonamento(true)
    await eseguiAzione(async () => {
      await window.api.abbonamenti.invalida(invalidaAbbonamentoTarget.id)
      await loadAbbonamenti()
    })
    setInvalidaAbbonamentoTarget(null)
    setIsInvalidandoAbbonamento(false)
  }

  async function handleSalvaDateAbbonamento(): Promise<void> {
    if (!modificaDateAbbTarget) return
    setIsSavingDateAbb(true)
    await eseguiAzione(async () => {
      const updated = await window.api.abbonamenti.updateDate(
        modificaDateAbbTarget.id,
        editAbbDataInizio,
        editAbbDataScadenza,
      )
      setAbbonamenti((prev) => prev.map((a) => (a.id === updated.id ? updated : a)))
      setModificaDateAbbTarget(null)
    })
    setIsSavingDateAbb(false)
  }

  /** Apre un PDF (stringa base64) in una nuova finestra */
  function apriPdf(base64: string): void {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    const blob = new Blob([bytes], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank')
  }

  async function handleVisualizzaPdf(ricevuta: RicevutaRow): Promise<void> {
    setPdfLoadingId(ricevuta.id)
    setPdfErrorId(null)
    try {
      const base64 = await window.api.pdf.genera({ ricevutaId: ricevuta.id })
      apriPdf(base64)
    } catch {
      setPdfErrorId(ricevuta.id)
    } finally {
      setPdfLoadingId(null)
    }
  }

  async function handleAnnullaRicevuta(): Promise<void> {
    if (!annullaRicevutaTarget) return
    setIsAnnullandoRicevuta(true)
    await eseguiAzione(async () => {
      const aggiornata = await window.api.ricevute.annulla(annullaRicevutaTarget.id)
      setRicevute((prev) => prev.map((r) => (r.id === aggiornata.id ? aggiornata : r)))
    })
    setAnnullaRicevutaTarget(null)
    setIsAnnullandoRicevuta(false)
  }

  function handleRicevutaCreata(ricevuta: RicevutaConRighe): void {
    setShowEmittiRicevuta(false)
    setRicevutaPreselect(undefined)
    // Aggiunge la nuova ricevuta in cima alla lista
    setRicevute((prev) => [ricevuta, ...prev])
  }

  async function handleAnonimizza(): Promise<void> {
    if (!cliente) return
    setIsAnonimizzando(true)
    try {
      await window.api.clienti.anonimizza(cliente.id)
      setShowAnonDialog(false)
      onClienteUpdated()
      onBack()
    } catch {
      setIsAnonimizzando(false)
      setShowAnonDialog(false)
      setErroreAzione(true)
    }
  }

  function handleEditSuccess(updated: ClienteRow): void {
    setCliente(updated)
    setShowEditModal(false)
    onClienteUpdated()
  }

  function handleCertSuccess(cert: CertificatoRow): void {
    setCertificati((prev) => {
      // Usa `id` (univoco per certificato) come chiave di deduplicazione,
      // non `cliente_id` che è uguale per tutti i certificati dello stesso cliente.
      const idx = prev.findIndex((c) => c.id === cert.id)
      if (idx >= 0) {
        const updated = [...prev]
        updated[idx] = cert
        return updated
      }
      return [cert, ...prev] // certificato nuovo: aggiungi in testa (più recente prima)
    })
    // Aggiorna anche il campo cert_scadenza sul cliente locale
    setCliente((prev) =>
      prev ? { ...prev, cert_scadenza: cert.data_scadenza, cert_tipo: cert.tipo } : prev,
    )
    setShowCertModal(false)
  }

  // ── Stati loading / error ─────────────────────────────────────────────────

  if (isLoadingCliente) {
    return (
      <div className="flex items-center justify-center py-24 gap-3 text-gray-600 dark:text-gray-400" role="status" aria-live="polite">
        <div className="w-6 h-6 rounded-full border-2 border-gray-300 border-t-primary-600 animate-spin" aria-hidden="true" />
        <span className="text-sm">{t('common.loading')}</span>
      </div>
    )
  }

  if (loadError || !cliente) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <p className="text-sm text-red-600 dark:text-red-400">
          {t('clienti.dettaglio.errore_caricamento')}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="text-sm text-primary-600 dark:text-primary-400 hover:underline"
        >
          {t('clienti.titolo')}
        </button>
      </div>
    )
  }

  // ── Dati derivati ─────────────────────────────────────────────────────────

  const minorenne = isMinorenne(cliente.data_nascita)
  const anonimizzato = cliente.stato === 'anonimizzato'
  const mascherato = (valore: string | null): string | null => (anonimizzato ? '***' : valore)

  // Certificato corrente = quello con data_scadenza più recente
  const certCorrente =
    certificati.length > 0
      ? certificati.reduce((a, b) => (a.data_scadenza > b.data_scadenza ? a : b))
      : null

  const statoCert = getStatoCert(
    certCorrente?.data_scadenza ?? cliente.cert_scadenza,
    expiryWarningDaysCertificates,
  )

  const nomeTipoIscrizione = (id: number): string =>
    tipiIscrizione.find((ti) => ti.id === id)?.nome ?? `#${id}`
  const tipoAbbonamento = (id: number): TipoAbbonamentoRow | undefined =>
    tipiAbbonamento.find((ta) => ta.id === id)

  const abbonamentiAttivi = abbonamenti.filter((a) => a.stato === 'attivo')
  const storicoAbbonamenti = abbonamenti.filter((a) => a.stato !== 'attivo')

  const riepilogoPronto = !isLoadingIscrizione && !isLoadingAbbonamenti
  const daIncassare = totaleDaIncassare([...storicoIscrizioni, ...abbonamenti])

  const eta = calcolaEta(cliente.data_nascita)
  const indirizzo = formatIndirizzo(cliente)
  const haTutore = cliente.tutore_id != null
  // Il minore con tutore riceve ricevute intestate al tutore: conta l'indirizzo del tutore.
  const indirizzoRicevuteMancante = !anonimizzato && !indirizzoIntestatarioCompleto(cliente)

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Breadcrumb / torna indietro */}
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        >
          <Icona d={ICONA_INDIETRO} />
          {t('clienti.titolo')}
        </button>
      </div>

      {/* Intestazione: identità, azioni principali e riepilogo dello stato */}
      <header className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-6 py-5">
        <div className="flex flex-col lg:flex-row lg:items-start gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">
                {anonimizzato ? '*** ***' : formatNomeCliente(cliente)}
              </h2>
              {minorenne && !anonimizzato && (
                <Badge variant="info">{t('clienti.dettaglio.minorenne')}</Badge>
              )}
              {anonimizzato && (
                <Badge variant="neutral">{t('clienti.dettaglio.stato_anonimizzato')}</Badge>
              )}
            </div>
            {cliente.numero_tessera && (
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                {t('clienti.dettaglio.tessera', { numero: cliente.numero_tessera })}
              </p>
            )}
          </div>

          {!anonimizzato && (
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button variant="secondary" onClick={() => setShowEditModal(true)}>
                {t('clienti.dettaglio.modifica')}
              </Button>
              <Button
                variant="primary"
                onClick={() => setShowEmittiRicevuta(true)}
                data-testid="btn-nuova-ricevuta"
              >
                <Icona d={ICONA_DOCUMENTO} />
                {t('ricevute.nuova')}
              </Button>
              <AltreAzioniMenu onAnonimizza={() => setShowAnonDialog(true)} />
            </div>
          )}
        </div>

        {!anonimizzato && (
          <dl
            className="mt-5 pt-4 border-t border-gray-100 dark:border-gray-800 grid grid-cols-1 sm:grid-cols-3 gap-4"
            data-testid="riepilogo-cliente"
          >
            <div>
              <dt className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {t('clienti.dettaglio.riepilogo_iscrizione')}
              </dt>
              <dd className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-900 dark:text-gray-100">
                {isLoadingIscrizione ? (
                  '…'
                ) : iscrizioneAttiva ? (
                  <>
                    <Badge variant="success">{t('iscrizioni.stato.attiva')}</Badge>
                    {t('clienti.dettaglio.fino_al', { data: formatData(iscrizioneAttiva.data_scadenza) })}
                  </>
                ) : (
                  <Badge variant="warning">{t('iscrizioni.stato.assente')}</Badge>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {t('clienti.dettaglio.sezione_certificato')}
              </dt>
              <dd className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-900 dark:text-gray-100">
                <ClientBadge statoCert={statoCert} />
                {certCorrente && t('clienti.dettaglio.fino_al', { data: formatData(certCorrente.data_scadenza) })}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {t('clienti.dettaglio.riepilogo_pagamenti')}
              </dt>
              <dd className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-900 dark:text-gray-100">
                {!riepilogoPronto ? (
                  '…'
                ) : daIncassare > 0 ? (
                  <Badge variant="warning">
                    {t('clienti.dettaglio.importo_da_incassare', { importo: formatValuta(daIncassare) })}
                  </Badge>
                ) : (
                  <Badge variant="success">{t('clienti.dettaglio.tutto_saldato')}</Badge>
                )}
              </dd>
            </div>
          </dl>
        )}
      </header>

      {/* Errore di un'azione: mai ignorato in silenzio */}
      {erroreAzione && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-800 dark:text-red-300"
        >
          <Icona d={ICONA_AVVISO} className="w-5 h-5 shrink-0" />
          <p className="flex-1">{t('common.error_generic')}</p>
          <button
            type="button"
            onClick={() => setErroreAzione(false)}
            className="font-medium underline underline-offset-2 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            {t('common.close')}
          </button>
        </div>
      )}

      {/* Colonna operativa (sinistra) e dati di riferimento (destra) sugli schermi larghi */}
      <div className="grid gap-6 items-start min-[1400px]:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6 min-w-0">
          {/* ── Iscrizione ─────────────────────────────────────────────── */}
          <Section title={t('clienti.dettaglio.sezione_iscrizione')} data-testid="tab-iscrizioni">
            {isLoadingIscrizione ? (
              <Spinner />
            ) : (
              <div className="space-y-4">
                {iscrizioneAttiva ? (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-base font-medium text-gray-900 dark:text-gray-100">
                            {nomeTipoIscrizione(iscrizioneAttiva.tipo_iscrizione_id)}
                          </p>
                          <Badge
                            data-testid={iscrizioneAttiva.stato === 'attiva' ? 'badge-iscrizione-attiva' : undefined}
                            variant={badgeStatoIscrizione(iscrizioneAttiva.stato)}
                          >
                            {t(`iscrizioni.stato.${iscrizioneAttiva.stato}`)}
                          </Badge>
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {formatData(iscrizioneAttiva.data_inizio)} → {formatData(iscrizioneAttiva.data_scadenza)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 sm:flex-col sm:items-end">
                        <span className="text-base font-medium tabular-nums text-gray-900 dark:text-gray-100">
                          {formatValuta(iscrizioneAttiva.prezzo)}
                        </span>
                        <PagamentoBadge stato={iscrizioneAttiva.stato_pagamento} />
                      </div>
                    </div>

                    {!anonimizzato && (
                      <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-gray-100 dark:border-gray-800">
                        <Button size="sm" onClick={() => handleTogglePagamentoIscrizione(iscrizioneAttiva)}>
                          {iscrizioneAttiva.stato_pagamento === 'da_incassare'
                            ? t('iscrizioni.segna_pagato')
                            : t('iscrizioni.segna_da_incassare')}
                        </Button>
                        <Button size="sm" onClick={() => setShowAssegnaIscrizione(true)} data-testid="btn-nuova-iscrizione">
                          {t('iscrizioni.rinnova')}
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => {
                            setEditDataInizio(iscrizioneAttiva.data_inizio)
                            setEditDataScadenza(iscrizioneAttiva.data_scadenza)
                            setShowModificaDateIscrizione(true)
                          }}
                        >
                          {t('iscrizioni.modifica_date')}
                        </Button>
                        <Button
                          size="sm"
                          variant="dangerGhost"
                          className="ml-auto"
                          onClick={() => setInvalidaIscrizioneTarget(iscrizioneAttiva)}
                        >
                          {t('iscrizioni.invalida')}
                        </Button>
                      </div>
                    )}

                    {/* Modifica date inline */}
                    {showModificaDateIscrizione && (
                      <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-4 space-y-3 bg-gray-50 dark:bg-gray-800/40">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="iscr-data-inizio" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                              {t('iscrizioni.form.data_inizio')}
                            </label>
                            <input
                              id="iscr-data-inizio"
                              type="date"
                              value={editDataInizio}
                              onChange={(e) => setEditDataInizio(e.target.value)}
                              disabled={isSavingDate}
                              className={inputDataClass}
                            />
                          </div>
                          <div>
                            <label htmlFor="iscr-data-scadenza" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                              {t('iscrizioni.form.data_scadenza')}
                            </label>
                            <input
                              id="iscr-data-scadenza"
                              type="date"
                              value={editDataScadenza}
                              onChange={(e) => setEditDataScadenza(e.target.value)}
                              disabled={isSavingDate}
                              className={inputDataClass}
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button size="sm" onClick={() => setShowModificaDateIscrizione(false)} disabled={isSavingDate}>
                            {t('common.cancel')}
                          </Button>
                          <Button size="sm" variant="primary" onClick={() => void handleSalvaDateIscrizione()} disabled={isSavingDate}>
                            {isSavingDate ? t('common.loading') : t('common.save')}
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <p className="text-sm text-gray-600 dark:text-gray-400 flex-1">{t('iscrizioni.nessuna')}</p>
                    {!anonimizzato && (
                      <Button variant="primary" onClick={() => setShowAssegnaIscrizione(true)} data-testid="btn-nuova-iscrizione">
                        {t('iscrizioni.assegna')}
                      </Button>
                    )}
                  </div>
                )}

                {/* Storico espandibile (anche senza iscrizione attiva) */}
                {storicoIscrizioni.length > 0 && (
                  <div>
                    <StoricoToggle
                      aperto={showStoricoIscrizioni}
                      conteggio={storicoIscrizioni.length}
                      onToggle={() => setShowStoricoIscrizioni((v) => !v)}
                    />
                    {showStoricoIscrizioni && (
                      <div className="mt-3 rounded-lg border border-gray-200 dark:border-gray-700 overflow-x-auto">
                        <table className="w-full text-sm">
                          <caption className="sr-only">{t('common.tabella_iscrizioni')}</caption>
                          <thead className="bg-gray-50 dark:bg-gray-800/60">
                            <tr>
                              <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-600 dark:text-gray-300">{t('iscrizioni.tipo')}</th>
                              <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-600 dark:text-gray-300">{t('iscrizioni.periodo')}</th>
                              <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-600 dark:text-gray-300">{t('catalogo.colonne.stato')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                            {storicoIscrizioni.map((iscr) => (
                              <tr key={iscr.id}>
                                <td className="px-3 py-2 text-gray-800 dark:text-gray-200">{nomeTipoIscrizione(iscr.tipo_iscrizione_id)}</td>
                                <td className="px-3 py-2 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                                  {formatData(iscr.data_inizio)} → {formatData(iscr.data_scadenza)}
                                </td>
                                <td className="px-3 py-2">
                                  <Badge variant={badgeStatoIscrizione(iscr.stato)}>{t(`iscrizioni.stato.${iscr.stato}`)}</Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </Section>

          {/* ── Abbonamenti ────────────────────────────────────────────── */}
          <Section
            title={t('clienti.dettaglio.sezione_abbonamenti')}
            data-testid="tab-abbonamenti"
            flush
            actions={
              !anonimizzato && (
                <Button
                  size="sm"
                  variant={iscrizioneAttiva ? 'primary' : 'secondary'}
                  data-testid="btn-nuovo-abbonamento"
                  onClick={() => { if (iscrizioneAttiva) setShowAssegnaAbbonamento(true) }}
                  aria-disabled={!iscrizioneAttiva}
                  aria-describedby={!iscrizioneAttiva ? 'errore-no-iscrizione-msg' : undefined}
                  className={iscrizioneAttiva ? '' : 'cursor-not-allowed text-gray-500 dark:text-gray-400'}
                >
                  {t('abbonamenti.assegna')}
                </Button>
              )
            }
          >
            {isLoadingAbbonamenti ? (
              <div className="px-5 py-4"><Spinner /></div>
            ) : (
              <div>
                {!iscrizioneAttiva && !isLoadingIscrizione && !anonimizzato && (
                  <div className="px-5 pt-4">
                    <div
                      data-testid="errore-no-iscrizione"
                      id="errore-no-iscrizione-msg"
                      className="flex items-start gap-2 px-4 py-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 text-sm text-amber-800 dark:text-amber-300"
                    >
                      <Icona d={ICONA_AVVISO} className="w-5 h-5 shrink-0" />
                      {t('iscrizioni.assegna_prima')}
                    </div>
                  </div>
                )}

                {abbonamentiAttivi.length === 0 ? (
                  <p className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">{t('abbonamenti.nessuno')}</p>
                ) : (
                  <ul
                    data-testid="lista-abbonamenti"
                    className="divide-y divide-gray-100 dark:divide-gray-800"
                  >
                    {abbonamentiAttivi.map((abb) => {
                      const tipo = tipoAbbonamento(abb.tipo_abbonamento_id)
                      const superaIscrizione =
                        iscrizioneAttiva !== null && abb.data_scadenza > iscrizioneAttiva.data_scadenza
                      return (
                        <li key={abb.id} className="px-5 py-4 flex flex-col md:flex-row md:items-center gap-3">
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              {tipo?.colore && (
                                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: tipo.colore }} aria-hidden="true" />
                              )}
                              <span className="text-base font-medium text-gray-900 dark:text-gray-100">
                                {tipo?.nome ?? `#${abb.tipo_abbonamento_id}`}
                              </span>
                              {superaIscrizione && (
                                <Badge variant="warning">
                                  <Icona d={ICONA_AVVISO} className="w-3.5 h-3.5 mr-1" />
                                  {t('abbonamenti.warning_scadenza')}
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                              {formatData(abb.data_inizio)} → {formatData(abb.data_scadenza)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 md:flex-col md:items-end md:w-32">
                            <span className="text-base font-medium tabular-nums text-gray-900 dark:text-gray-100">
                              {formatValuta(abb.prezzo)}
                            </span>
                            <PagamentoBadge stato={abb.stato_pagamento} />
                          </div>
                          {!anonimizzato && (
                            <div className="flex flex-wrap gap-2 md:justify-end">
                              <Button size="sm" onClick={() => handleTogglePagamentoAbbonamento(abb)}>
                                {abb.stato_pagamento === 'da_incassare'
                                  ? t('abbonamenti.segna_pagato')
                                  : t('abbonamenti.segna_da_incassare')}
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => {
                                  setEditAbbDataInizio(abb.data_inizio)
                                  setEditAbbDataScadenza(abb.data_scadenza)
                                  setModificaDateAbbTarget(abb)
                                }}
                              >
                                {t('abbonamenti.modifica_date')}
                              </Button>
                              <Button size="sm" variant="dangerGhost" onClick={() => setInvalidaAbbonamentoTarget(abb)}>
                                {t('abbonamenti.invalida')}
                              </Button>
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}

                {/* Storico abbonamenti (scaduti e invalidati) */}
                {storicoAbbonamenti.length > 0 && (
                  <div className="px-5 py-4 border-t border-gray-100 dark:border-gray-800">
                    <StoricoToggle
                      aperto={showStoricoAbbonamenti}
                      conteggio={storicoAbbonamenti.length}
                      onToggle={() => setShowStoricoAbbonamenti((v) => !v)}
                    />
                    {showStoricoAbbonamenti && (
                      <div className="mt-3 rounded-lg border border-gray-200 dark:border-gray-700 overflow-x-auto">
                        <table className="w-full text-sm">
                          <caption className="sr-only">{t('common.tabella_abbonamenti')}</caption>
                          <thead className="bg-gray-50 dark:bg-gray-800/60">
                            <tr>
                              <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-600 dark:text-gray-300">{t('abbonamenti.colonne.tipo')}</th>
                              <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-600 dark:text-gray-300">{t('abbonamenti.colonne.periodo')}</th>
                              <th scope="col" className="px-3 py-2 text-left text-xs font-medium text-gray-600 dark:text-gray-300">{t('abbonamenti.colonne.stato')}</th>
                              <th scope="col" className="px-3 py-2 text-right text-xs font-medium text-gray-600 dark:text-gray-300">{t('abbonamenti.colonne.prezzo')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                            {storicoAbbonamenti.map((abb) => (
                              <tr key={abb.id}>
                                <td className="px-3 py-2 text-gray-800 dark:text-gray-200">
                                  {tipoAbbonamento(abb.tipo_abbonamento_id)?.nome ?? `#${abb.tipo_abbonamento_id}`}
                                </td>
                                <td className="px-3 py-2 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                                  {formatData(abb.data_inizio)} → {formatData(abb.data_scadenza)}
                                </td>
                                <td className="px-3 py-2">
                                  <Badge variant={badgeStatoAbbonamento(abb.stato)}>{t(`abbonamenti.stato.${abb.stato}`)}</Badge>
                                </td>
                                <td className="px-3 py-2 text-right tabular-nums text-gray-800 dark:text-gray-200">
                                  {formatValuta(abb.prezzo)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </Section>

          {/* ── Ricevute ───────────────────────────────────────────────── */}
          <Section title={t('clienti.dettaglio.sezione_ricevute')} data-testid="tab-ricevute" flush>
            {isLoadingRicevute ? (
              <div className="px-5 py-4"><Spinner /></div>
            ) : ricevute.length === 0 ? (
              <p className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">{t('ricevute.nessuna')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <caption className="sr-only">{t('common.tabella_ricevute')}</caption>
                  <thead className="border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th scope="col" className="pl-5 pr-3 py-3 text-left text-xs font-medium text-gray-600 dark:text-gray-300">{t('ricevute.colonne.numero')}</th>
                      <th scope="col" className="px-3 py-3 text-left text-xs font-medium text-gray-600 dark:text-gray-300">{t('ricevute.colonne.data')}</th>
                      <th scope="col" className="px-3 py-3 text-right text-xs font-medium text-gray-600 dark:text-gray-300">{t('ricevute.colonne.importo')}</th>
                      <th scope="col" className="px-3 py-3 text-left text-xs font-medium text-gray-600 dark:text-gray-300">{t('ricevute.colonne.metodo')}</th>
                      <th scope="col" className="px-3 py-3 text-left text-xs font-medium text-gray-600 dark:text-gray-300">{t('ricevute.colonne.stato')}</th>
                      <th scope="col" className="pl-3 pr-5 py-3 text-right text-xs font-medium text-gray-600 dark:text-gray-300">{t('common.actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {ricevute.map((r) => {
                      const annullata = r.stato === 'annullata'
                      return (
                        <tr key={r.id} data-testid="ricevuta-id" data-id={r.id}>
                          <td className="pl-5 pr-3 py-3 tabular-nums font-medium text-gray-900 dark:text-gray-100">
                            <span data-testid="numero-ricevuta">{r.anno}-{r.numero}</span>
                          </td>
                          <td className="px-3 py-3 text-gray-700 dark:text-gray-300">{formatData(r.data_emissione)}</td>
                          <td
                            className={[
                              'px-3 py-3 text-right tabular-nums font-medium',
                              annullata ? 'line-through text-gray-500 dark:text-gray-400' : 'text-gray-900 dark:text-gray-100',
                            ].join(' ')}
                          >
                            {formatValuta(r.totale)}
                          </td>
                          <td className="px-3 py-3 text-gray-700 dark:text-gray-300">
                            {t(`iscrizioni.metodo.${r.metodo_pagamento}`, { defaultValue: r.metodo_pagamento })}
                          </td>
                          <td className="px-3 py-3">
                            <Badge variant={annullata ? 'danger' : 'neutral'}>{t(`ricevute.stato.${r.stato}`)}</Badge>
                          </td>
                          <td className="pl-3 pr-5 py-3">
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              {pdfErrorId === r.id && (
                                <span role="alert" className="text-xs text-red-700 dark:text-red-400">
                                  {t('ricevute.errore_pdf')}
                                </span>
                              )}
                              <Button
                                size="sm"
                                data-testid="btn-scarica-pdf"
                                onClick={() => void handleVisualizzaPdf(r)}
                                disabled={pdfLoadingId === r.id}
                                aria-label={`${t('ricevute.azioni.visualizza')} ${t('common.apre_nuova_finestra')}`}
                              >
                                {t('ricevute.azioni.visualizza')}
                              </Button>
                              {!annullata && !anonimizzato && (
                                <Button size="sm" variant="dangerGhost" onClick={() => setAnnullaRicevutaTarget(r)}>
                                  {t('ricevute.azioni.annulla')}
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Section>
        </div>

        {/* ── Colonna dati di riferimento ─────────────────────────────── */}
        <div className="space-y-6 min-w-0">
          {/* Certificato medico */}
          <Section
            title={t('clienti.dettaglio.sezione_certificato')}
            actions={
              !anonimizzato && (
                <Button size="sm" onClick={() => setShowCertModal(true)}>
                  {t('clienti.dettaglio.aggiorna_certificato')}
                </Button>
              )
            }
          >
            {certCorrente ? (
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                    {certCorrente.tipo === 'agonistico'
                      ? t('clienti.certificato.tipo_agonistico')
                      : t('clienti.certificato.tipo_non_agonistico')}
                  </p>
                  <ClientBadge statoCert={statoCert} />
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {t('clienti.certificato.scadenza')}: {formatData(certCorrente.data_scadenza)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-gray-600 dark:text-gray-400">{t('clienti.dettaglio.nessun_certificato')}</p>
            )}
          </Section>

          {/* Anagrafica */}
          <Section title={t('clienti.dettaglio.sezione_anagrafica')}>
            <dl className="grid grid-cols-1 sm:grid-cols-2 min-[1400px]:grid-cols-1 gap-x-6 gap-y-4">
              <InfoRow label={t('clienti.form.cf')} value={mascherato(cliente.codice_fiscale)} />
              <InfoRow label={t('clienti.form.data_nascita')}>
                {cliente.data_nascita ? (
                  <>
                    {formatData(cliente.data_nascita)}
                    {eta !== null && (
                      <span className="text-gray-600 dark:text-gray-400"> · {t('clienti.dettaglio.eta', { count: eta })}</span>
                    )}
                  </>
                ) : (
                  '—'
                )}
              </InfoRow>
              <InfoRow
                label={t('clienti.form.sesso')}
                value={
                  cliente.sesso === 'M'
                    ? t('clienti.form.sesso_m')
                    : cliente.sesso === 'F'
                      ? t('clienti.form.sesso_f')
                      : null
                }
              />
              <InfoRow label={t('clienti.form.telefono')} value={mascherato(cliente.telefono)} />
              <InfoRow label={t('clienti.form.email')} value={mascherato(cliente.email)} />
              <div className="sm:col-span-2 min-[1400px]:col-span-1">
                <InfoRow label={t('clienti.dettaglio.indirizzo')}>
                  {mascherato(indirizzo) ?? '—'}
                  {indirizzoRicevuteMancante && !(minorenne && haTutore) && (
                    <span className="mt-1 flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
                      <Icona d={ICONA_AVVISO} className="w-4 h-4 shrink-0" />
                      {t('clienti.dettaglio.indirizzo_per_ricevute')}
                    </span>
                  )}
                </InfoRow>
              </div>
              {cliente.note && (
                <div className="sm:col-span-2 min-[1400px]:col-span-1">
                  <InfoRow label={t('clienti.form.note')} value={cliente.note} />
                </div>
              )}
            </dl>
            <p className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-800 text-xs text-gray-600 dark:text-gray-400">
              {t('clienti.dettaglio.cliente_dal', { data: formatData(cliente.data_inserimento) })}
            </p>
          </Section>

          {/* Tutore legale: per i minori (collegato o da collegare) */}
          {!anonimizzato && (minorenne || haTutore) && (
            <Section title={t('clienti.dettaglio.sezione_tutore')} flush={haTutore} data-testid="sezione-tutore">
              {haTutore && cliente.tutore_id != null ? (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenCliente(cliente.tutore_id as number)}
                    className="group w-full flex items-center gap-4 px-5 py-3 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500"
                    data-testid="link-tutore"
                  >
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium text-gray-900 dark:text-gray-100 transition-colors group-hover:text-primary-600 dark:group-hover:text-primary-400">
                        {formatNomeCliente({ nome: cliente.tutore_nome ?? '', cognome: cliente.tutore_cognome ?? '' })}
                      </span>
                      <span className="block mt-0.5 text-xs tabular-nums text-gray-600 dark:text-gray-400 truncate">
                        {cliente.tutore_cf}
                      </span>
                    </span>
                    <Icona
                      d={ICONA_AVANTI}
                      className="w-4 h-4 shrink-0 text-gray-400 transition motion-safe:group-hover:translate-x-0.5 group-hover:text-primary-600 dark:group-hover:text-primary-400"
                    />
                  </button>
                  {minorenne && indirizzoRicevuteMancante && (
                    <p className="flex items-center gap-1.5 px-5 pb-3 text-xs text-amber-700 dark:text-amber-400">
                      <Icona d={ICONA_AVVISO} className="w-4 h-4 shrink-0" />
                      {t('clienti.dettaglio.indirizzo_tutore_per_ricevute')}
                    </p>
                  )}
                </>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-300">
                    <Icona d={ICONA_AVVISO} className="w-5 h-5 shrink-0" />
                    <div>
                      <p className="font-medium">{t('clienti.form.tutore_nessuno')}</p>
                      <p className="mt-0.5">{t('ricevute.form.blocco_tutore_mancante')}</p>
                    </div>
                  </div>
                  <Button size="sm" onClick={() => setShowEditModal(true)} data-testid="btn-collega-tutore">
                    {t('clienti.dettaglio.collega_tutore')}
                  </Button>
                </div>
              )}
            </Section>
          )}

          {/* Tutelati: clienti di cui questo cliente è tutore legale */}
          {tutelati.length > 0 && (
            <Section title={t('clienti.dettaglio.sezione_tutelati')} flush data-testid="sezione-tutelati">
              <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                {tutelati.map((tutelato) => (
                  <li key={tutelato.id}>
                    <button
                      type="button"
                      onClick={() => onOpenCliente(tutelato.id)}
                      className="group w-full flex items-center gap-4 px-5 py-3 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500"
                      data-testid={`tutelato-${tutelato.id}`}
                    >
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-medium text-gray-900 dark:text-gray-100 transition-colors group-hover:text-primary-600 dark:group-hover:text-primary-400">
                          {formatNomeCliente(tutelato)}
                        </span>
                        <span className="block mt-0.5 text-xs tabular-nums text-gray-600 dark:text-gray-400 truncate">
                          {tutelato.codice_fiscale}
                        </span>
                      </span>
                      <Icona
                        d={ICONA_AVANTI}
                        className="w-4 h-4 shrink-0 text-gray-400 transition motion-safe:group-hover:translate-x-0.5 group-hover:text-primary-600 dark:group-hover:text-primary-400"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>

      {/* Modal modifica cliente */}
      <Modal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title={t('clienti.form.titolo_modifica')}
        maxWidth="max-w-2xl"
      >
        <ClientForm
          mode="edit"
          initialData={cliente}
          onSuccess={handleEditSuccess}
          onCancel={() => setShowEditModal(false)}
        />
      </Modal>

      {/* Modal aggiorna certificato */}
      <Modal
        isOpen={showCertModal}
        onClose={() => setShowCertModal(false)}
        title={t('clienti.certificato.form_titolo')}
      >
        <CertificatoForm
          clienteId={cliente.id}
          onSuccess={handleCertSuccess}
          onCancel={() => setShowCertModal(false)}
        />
      </Modal>

      {/* Dialog anonimizzazione */}
      <ConfirmDialog
        isOpen={showAnonDialog}
        onClose={() => setShowAnonDialog(false)}
        onConfirm={() => void handleAnonimizza()}
        title={t('clienti.anonimizza.titolo')}
        message={t('clienti.anonimizza.messaggio')}
        confirmLabel={t('clienti.anonimizza.conferma')}
        cancelLabel={t('clienti.anonimizza.annulla')}
        variant="danger"
        isLoading={isAnonimizzando}
      />

      {/* Modal assegna / rinnova iscrizione */}
      <Modal
        isOpen={showAssegnaIscrizione}
        onClose={() => setShowAssegnaIscrizione(false)}
        title={iscrizioneAttiva ? t('iscrizioni.rinnova') : t('iscrizioni.assegna')}
      >
        <AssegnaIscrizioneForm
          clienteId={clienteId}
          tipiDisponibili={tipiIscrizione}
          iscrizioneAttiva={iscrizioneAttiva}
          onSuccess={(iscrizione, emettiRicevuta) => {
            setShowAssegnaIscrizione(false)
            setIscrizioneAttiva(iscrizione)
            void loadIscrizione()
            if (emettiRicevuta) {
              setRicevutaPreselect({ tipo: 'iscrizione', riferimentoId: iscrizione.id })
              setShowEmittiRicevuta(true)
            }
          }}
          onCancel={() => setShowAssegnaIscrizione(false)}
        />
      </Modal>

      {/* Modal assegna abbonamento */}
      <Modal
        isOpen={showAssegnaAbbonamento}
        onClose={() => setShowAssegnaAbbonamento(false)}
        title={t('abbonamenti.assegna')}
      >
        <AssegnaAbbonamentoForm
          clienteId={clienteId}
          tipiDisponibili={tipiAbbonamento}
          iscrizioneAttiva={iscrizioneAttiva}
          onSuccess={(abbonamento, emettiRicevuta) => {
            setShowAssegnaAbbonamento(false)
            void loadAbbonamenti()
            if (emettiRicevuta) {
              setRicevutaPreselect({ tipo: 'abbonamento', riferimentoId: abbonamento.id })
              setShowEmittiRicevuta(true)
            }
          }}
          onCancel={() => setShowAssegnaAbbonamento(false)}
        />
      </Modal>

      {/* Dialog invalida iscrizione */}
      <ConfirmDialog
        isOpen={invalidaIscrizioneTarget !== null}
        onClose={() => setInvalidaIscrizioneTarget(null)}
        onConfirm={() => void handleInvalidaIscrizione()}
        title={t('iscrizioni.invalida_conferma_titolo')}
        message={t('iscrizioni.invalida_conferma_msg')}
        confirmLabel={t('iscrizioni.invalida')}
        variant="danger"
        isLoading={isInvalidandoIscrizione}
      />

      {/* Dialog invalida abbonamento */}
      <ConfirmDialog
        isOpen={invalidaAbbonamentoTarget !== null}
        onClose={() => setInvalidaAbbonamentoTarget(null)}
        onConfirm={() => void handleInvalidaAbbonamento()}
        title={t('abbonamenti.invalida_conferma_titolo')}
        message={t('abbonamenti.invalida_conferma_msg')}
        confirmLabel={t('abbonamenti.invalida')}
        variant="danger"
        isLoading={isInvalidandoAbbonamento}
      />

      {/* Modal modifica date abbonamento */}
      <Modal
        isOpen={modificaDateAbbTarget !== null}
        onClose={() => setModificaDateAbbTarget(null)}
        title={t('abbonamenti.modifica_date')}
        isDirty={
          !!modificaDateAbbTarget &&
          (editAbbDataInizio !== modificaDateAbbTarget.data_inizio ||
            editAbbDataScadenza !== modificaDateAbbTarget.data_scadenza)
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="abb-data-inizio" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('abbonamenti.form.data_inizio')}
              </label>
              <input
                id="abb-data-inizio"
                type="date"
                value={editAbbDataInizio}
                onChange={(e) => setEditAbbDataInizio(e.target.value)}
                disabled={isSavingDateAbb}
                className={inputDataClass}
              />
            </div>
            <div>
              <label htmlFor="abb-data-scadenza" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('abbonamenti.form.data_scadenza')}
              </label>
              <input
                id="abb-data-scadenza"
                type="date"
                value={editAbbDataScadenza}
                onChange={(e) => setEditAbbDataScadenza(e.target.value)}
                disabled={isSavingDateAbb}
                className={inputDataClass}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button size="sm" onClick={() => setModificaDateAbbTarget(null)} disabled={isSavingDateAbb}>
              {t('common.cancel')}
            </Button>
            <Button size="sm" variant="primary" onClick={() => void handleSalvaDateAbbonamento()} disabled={isSavingDateAbb}>
              {isSavingDateAbb ? t('common.loading') : t('common.save')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal emetti ricevuta */}
      <Modal
        isOpen={showEmittiRicevuta}
        onClose={() => { setShowEmittiRicevuta(false); setRicevutaPreselect(undefined) }}
        title={t('ricevute.form.titolo')}
        maxWidth="max-w-2xl"
      >
        <EmittiRicevutaForm
          clienteId={clienteId}
          cliente={cliente}
          preselect={ricevutaPreselect}
          onSuccess={handleRicevutaCreata}
          onCancel={() => { setShowEmittiRicevuta(false); setRicevutaPreselect(undefined) }}
        />
      </Modal>

      {/* Dialog annulla ricevuta — invariante 5 */}
      <ConfirmDialog
        isOpen={annullaRicevutaTarget !== null}
        onClose={() => setAnnullaRicevutaTarget(null)}
        onConfirm={() => void handleAnnullaRicevuta()}
        title={t('ricevute.annulla_dialog.titolo')}
        message={t('ricevute.annulla_dialog.messaggio')}
        confirmLabel={t('ricevute.annulla_dialog.conferma')}
        cancelLabel={t('ricevute.annulla_dialog.annulla')}
        variant="danger"
        isLoading={isAnnullandoRicevuta}
      />
    </div>
  )
}
