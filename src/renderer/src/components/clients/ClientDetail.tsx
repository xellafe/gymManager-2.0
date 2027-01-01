import React, { useCallback, useEffect, useState } from 'react'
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
import { formatNomeCliente, isMinorenne, totaleDaIncassare } from '../../utils/dominio'
import { formatData } from '../../utils/formato'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import MenuAzioni, { type VoceMenu } from '../ui/MenuAzioni'
import Modal from '../ui/Modal'
import ConfirmDialog from '../ui/ConfirmDialog'
import { AzioniTestata, TitoloTestata } from '../ui/Testata'
import { getStatoCert } from './ClientBadge'
import ClientForm from './ClientForm'
import CertificatoForm from '../certificati/CertificatoForm'
import AssegnaIscrizioneForm from '../memberships/AssegnaIscrizioneForm'
import AssegnaAbbonamentoForm from '../memberships/AssegnaAbbonamentoForm'
import EmittiRicevutaForm from '../receipts/EmittiRicevutaForm'
import { numeroRicevuta, parametriAnnullamento } from '../../utils/ricevute'
import { apriPdfBase64, scaricaPdfBase64 } from '../../utils/pdf'
import Icona from '../ui/Icona'
import { CampiDate, type Date2 } from './dettaglio/comuni'
import DaIncassareDialog, { type VoceSospesa } from './dettaglio/DaIncassareDialog'
import RiepilogoCliente from './dettaglio/RiepilogoCliente'
import SezioneIscrizione from './dettaglio/SezioneIscrizione'
import SezioneAbbonamenti from './dettaglio/SezioneAbbonamenti'
import SezioneRicevute from './dettaglio/SezioneRicevute'
import SezioneCertificato from './dettaglio/SezioneCertificato'
import SezioneAnagrafica from './dettaglio/SezioneAnagrafica'

interface ClientDetailProps {
  clienteId: number
  onBack: () => void
  onClienteUpdated: () => void
  /** Apre il dettaglio di un altro cliente (tutore o tutelato). */
  onOpenCliente: (id: number) => void
  /** Apre la pagina Ricevute filtrata su questo cliente. */
  onVediRicevute: (cliente: ClienteRow) => void
}

export default function ClientDetail({
  clienteId,
  onBack,
  onClienteUpdated,
  onOpenCliente,
  onVediRicevute,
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
  const [showRimuoviCert, setShowRimuoviCert] = useState(false)
  const [isRimuovendoCert, setIsRimuovendoCert] = useState(false)
  const [erroreRimuoviCert, setErroreRimuoviCert] = useState(false)
  const [showAnonDialog, setShowAnonDialog] = useState(false)
  const [isAnonimizzando, setIsAnonimizzando] = useState(false)

  const [showDaIncassare, setShowDaIncassare] = useState(false)

  // ── Stato iscrizione ───────────────────────────────────────────────────────
  const [iscrizioneAttiva, setIscrizioneAttiva] = useState<IscrizioneClienteRow | null>(null)
  const [storicoIscrizioni, setStoricoIscrizioni] = useState<IscrizioneClienteRow[]>([])
  const [tipiIscrizione, setTipiIscrizione] = useState<TipoIscrizioneRow[]>([])
  const [isLoadingIscrizione, setIsLoadingIscrizione] = useState(true)
  const [showAssegnaIscrizione, setShowAssegnaIscrizione] = useState(false)
  const [invalidaIscrizioneTarget, setInvalidaIscrizioneTarget] =
    useState<IscrizioneClienteRow | null>(null)
  const [isInvalidandoIscrizione, setIsInvalidandoIscrizione] = useState(false)

  // Date in modifica sotto l'iscrizione; null se chiuse
  const [dateIscrizione, setDateIscrizione] = useState<Date2 | null>(null)
  const [isSavingDate, setIsSavingDate] = useState(false)

  // ── Stato abbonamenti ──────────────────────────────────────────────────────
  const [abbonamenti, setAbbonamenti] = useState<AbbonamentoClienteRow[]>([])
  const [tipiAbbonamento, setTipiAbbonamento] = useState<TipoAbbonamentoRow[]>([])
  const [isLoadingAbbonamenti, setIsLoadingAbbonamenti] = useState(true)
  const [showAssegnaAbbonamento, setShowAssegnaAbbonamento] = useState(false)
  const [invalidaAbbonamentoTarget, setInvalidaAbbonamentoTarget] =
    useState<AbbonamentoClienteRow | null>(null)
  const [isInvalidandoAbbonamento, setIsInvalidandoAbbonamento] = useState(false)
  const [modificaDateAbbTarget, setModificaDateAbbTarget] =
    useState<AbbonamentoClienteRow | null>(null)
  const [dateAbb, setDateAbb] = useState<Date2>({ inizio: '', scadenza: '' })
  const [isSavingDateAbb, setIsSavingDateAbb] = useState(false)

  // ── Stato ricevute ─────────────────────────────────────────────────────────
  const [ricevute, setRicevute] = useState<RicevutaRow[]>([])
  const [isLoadingRicevute, setIsLoadingRicevute] = useState(true)
  const [showEmittiRicevuta, setShowEmittiRicevuta] = useState(false)
  const [ricevutaPreselect, setRicevutaPreselect] = useState<
    { tipo: 'iscrizione' | 'abbonamento'; riferimentoId: number; sola?: boolean } | undefined
  >(undefined)
  const [annullaRicevutaTarget, setAnnullaRicevutaTarget] = useState<RicevutaRow | null>(null)
  const [isAnnullandoRicevuta, setIsAnnullandoRicevuta] = useState(false)
  const [pdfLoadingId, setPdfLoadingId] = useState<number | null>(null)
  const [pdfErrorId, setPdfErrorId] = useState<number | null>(null)
  /** Voci senza ricevuta, come «abbonamento-12»: solo per loro si propone di emetterla. */
  const [senzaRicevuta, setSenzaRicevuta] = useState<Set<string>>(new Set())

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

  // Le riletture dopo un'azione sono silenziose: lo storico aperto e il focus restano dove sono
  const loadIscrizione = useCallback(async (): Promise<void> => {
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

  // Si rilegge quando cambiano voci o ricevute
  useEffect(() => {
    window.api.ricevute
      .vociPagabili(clienteId)
      .then((voci) => setSenzaRicevuta(new Set(voci.map((v) => `${v.tipo}-${v.riferimentoId}`))))
      .catch(() => setSenzaRicevuta(new Set()))
  }, [clienteId, storicoIscrizioni, abbonamenti, ricevute])

  /** Esegue un'azione e, se fallisce, mostra l'errore invece di ignorarlo. */
  async function eseguiAzione(azione: () => Promise<void>): Promise<void> {
    setErroreAzione(false)
    try {
      await azione()
    } catch {
      setErroreAzione(true)
    }
  }

  async function salvaPagamento(
    tipo: 'iscrizione' | 'abbonamento',
    id: number,
    stato: 'pagato' | 'da_incassare',
  ): Promise<void> {
    if (tipo === 'iscrizione') {
      await window.api.iscrizioni.setPagamento({ id, stato })
      await loadIscrizione()
    } else {
      await window.api.abbonamenti.setPagamento({ id, stato })
      await loadAbbonamenti()
    }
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
    if (!iscrizioneAttiva || !dateIscrizione) return
    setIsSavingDate(true)
    await eseguiAzione(async () => {
      const updated = await window.api.iscrizioni.updateDate(
        iscrizioneAttiva.id,
        dateIscrizione.inizio,
        dateIscrizione.scadenza,
      )
      setIscrizioneAttiva(updated)
      setStoricoIscrizioni((prev) => prev.map((i) => (i.id === updated.id ? updated : i)))
      setDateIscrizione(null)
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
        dateAbb.inizio,
        dateAbb.scadenza,
      )
      setAbbonamenti((prev) => prev.map((a) => (a.id === updated.id ? updated : a)))
      setModificaDateAbbTarget(null)
    })
    setIsSavingDateAbb(false)
  }

  async function conPdf(ricevuta: RicevutaRow, azione: (base64: string) => void): Promise<void> {
    setPdfLoadingId(ricevuta.id)
    setPdfErrorId(null)
    try {
      azione(await window.api.pdf.genera({ ricevutaId: ricevuta.id }))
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

  /**
   * La finestra si può chiudere con la X o Esc anche a ricevuta già emessa: l'elenco si rilegge
   * sempre, e con lui le voci ancora senza ricevuta.
   */
  function chiudiEmetti(): void {
    setShowEmittiRicevuta(false)
    setRicevutaPreselect(undefined)
    window.api.ricevute
      .list({ clienteId })
      .then(setRicevute)
      .catch(() => {})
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
    onClienteUpdated()
  }

  function chiudiRimuoviCert(): void {
    setShowRimuoviCert(false)
    setErroreRimuoviCert(false)
  }

  async function handleRimuoviCert(): Promise<void> {
    setIsRimuovendoCert(true)
    setErroreRimuoviCert(false)
    try {
      await window.api.certificati.rimuovi(clienteId)
      setCertificati([])
      setCliente((prev) => (prev ? { ...prev, cert_scadenza: null, cert_tipo: null } : prev))
      chiudiRimuoviCert()
      onClienteUpdated()
    } catch {
      setErroreRimuoviCert(true)
    } finally {
      setIsRimuovendoCert(false)
    }
  }

  function emettiRicevutaPer(tipo: 'iscrizione' | 'abbonamento', riferimentoId: number): void {
    setRicevutaPreselect({ tipo, riferimentoId, sola: true })
    setShowEmittiRicevuta(true)
  }

  function voceEmetti(tipo: 'iscrizione' | 'abbonamento', id: number): VoceMenu[] {
    return senzaRicevuta.has(`${tipo}-${id}`)
      ? [{ label: t('ricevute.nuova'), onClick: () => emettiRicevutaPer(tipo, id) }]
      : []
  }

  /** Pagamento e ricevuta: valgono anche per le voci scadute. */
  function vociPagamento(
    tipo: 'iscrizione' | 'abbonamento',
    { id, stato_pagamento }: { id: number; stato_pagamento: 'pagato' | 'da_incassare' },
  ): VoceMenu[] {
    const daPagare = stato_pagamento === 'da_incassare'
    return [
      {
        label: daPagare ? t('abbonamenti.segna_pagato') : t('abbonamenti.segna_da_incassare'),
        onClick: () => void eseguiAzione(() => salvaPagamento(tipo, id, daPagare ? 'pagato' : 'da_incassare')),
      },
      ...voceEmetti(tipo, id),
    ]
  }

  function vociIscrizione(iscrizione: IscrizioneClienteRow): VoceMenu[] {
    return [
      ...vociPagamento('iscrizione', iscrizione),
      {
        label: t('iscrizioni.modifica_date'),
        onClick: () => setDateIscrizione({ inizio: iscrizione.data_inizio, scadenza: iscrizione.data_scadenza }),
      },
      { label: t('iscrizioni.invalida'), onClick: () => setInvalidaIscrizioneTarget(iscrizione), pericolosa: true },
    ]
  }

  function vociAbbonamento(abb: AbbonamentoClienteRow): VoceMenu[] {
    return [
      ...vociPagamento('abbonamento', abb),
      {
        label: t('abbonamenti.modifica_date'),
        onClick: () => {
          setDateAbb({ inizio: abb.data_inizio, scadenza: abb.data_scadenza })
          setModificaDateAbbTarget(abb)
        },
      },
      { label: t('abbonamenti.invalida'), onClick: () => setInvalidaAbbonamentoTarget(abb), pericolosa: true },
    ]
  }

  // ── Stati loading / error ─────────────────────────────────────────────────

  if (isLoadingCliente) {
    return (
      <div className="flex items-center justify-center py-24 gap-4 text-gray-600 dark:text-gray-400" role="status" aria-live="polite">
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

  const anonimizzato = cliente.stato === 'anonimizzato'

  // Certificato corrente = l'ultimo registrato: "Aggiorna" sostituisce il precedente anche a parità di scadenza
  const certCorrente =
    certificati.length > 0
      ? certificati.reduce((a, b) => (a.id > b.id ? a : b))
      : null

  const scadenzaCert = certCorrente?.data_scadenza ?? cliente.cert_scadenza ?? null
  const statoCert = getStatoCert(scadenzaCert, expiryWarningDaysCertificates)

  const nomeTipoIscrizione = (id: number): string =>
    tipiIscrizione.find((ti) => ti.id === id)?.nome ?? `#${id}`
  const tipoAbbonamento = (id: number): TipoAbbonamentoRow | undefined =>
    tipiAbbonamento.find((ta) => ta.id === id)
  const nomeTipoAbbonamento = (id: number): string => tipoAbbonamento(id)?.nome ?? `#${id}`

  const abbonamentiAttivi = abbonamenti.filter((a) => a.stato === 'attivo')

  // Voci con un importo ancora da incassare, anche scadute, dalla più vecchia
  const sospesi: VoceSospesa[] = [
    ...storicoIscrizioni
      .filter((i) => totaleDaIncassare([i]) > 0)
      .map((i) => ({
        ...i,
        tipo: 'iscrizione' as const,
        nome: nomeTipoIscrizione(i.tipo_iscrizione_id),
        inCorso: i.stato === 'attiva',
        stato: t(`iscrizioni.stato.${i.stato}`),
      })),
    ...abbonamenti
      .filter((a) => totaleDaIncassare([a]) > 0)
      .map((a) => ({
        ...a,
        tipo: 'abbonamento' as const,
        nome: nomeTipoAbbonamento(a.tipo_abbonamento_id),
        inCorso: a.stato === 'attivo',
        stato: t(`abbonamenti.stato.${a.stato}`),
      })),
  ].sort((a, b) => a.data_inizio.localeCompare(b.data_inizio))
  const totaleSospesi = sospesi.reduce((somma, v) => somma + v.prezzo, 0)
  const daIncassare =
    isLoadingIscrizione || isLoadingAbbonamenti
      ? null
      : { totale: totaleSospesi, voci: sospesi.map((v) => v.nome) }

  const nome = anonimizzato ? '*** ***' : formatNomeCliente(cliente)

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      <TitoloTestata indietro={{ etichetta: t('clienti.titolo'), onClick: onBack }}>
        {/* Un nome lungo si scrive più piccolo e va a capo: mai troncato */}
        <span className="flex items-center gap-4">
          <span
            className={`min-w-0 whitespace-normal [overflow-wrap:anywhere] ${
              nome.length > 50 ? 'text-sm' : nome.length > 24 ? 'text-base leading-5' : ''
            }`}
          >
            {nome}
          </span>
          {anonimizzato && <Badge variant="neutral">{t('clienti.dettaglio.stato_anonimizzato')}</Badge>}
        </span>
      </TitoloTestata>

      {!anonimizzato && (
        <AzioniTestata>
          <Button onClick={() => setShowEditModal(true)}>{t('clienti.dettaglio.modifica')}</Button>
          <Button variant="primary" onClick={() => setShowEmittiRicevuta(true)} data-testid="btn-nuova-ricevuta">
            {t('ricevute.nuova')}
          </Button>
          <MenuAzioni
            testo={t('clienti.dettaglio.altre_azioni')}
            etichetta={t('clienti.dettaglio.altre_azioni')}
            data-testid="btn-altre-azioni"
            voci={[
              {
                label: t('abbonamenti.assegna'),
                onClick: () => setShowAssegnaAbbonamento(true),
                disabled: !iscrizioneAttiva,
                motivo: t('iscrizioni.assegna_prima'),
              },
              { label: t('clienti.dettaglio.anonimizza'), onClick: () => setShowAnonDialog(true), pericolosa: true },
            ]}
          />
        </AzioniTestata>
      )}

      {/* Errore di un'azione: mai ignorato in silenzio */}
      {erroreAzione && (
        <div
          role="alert"
          className="flex items-start gap-4 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-800 dark:text-red-300"
        >
          <Icona nome="alert-triangle" />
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

      {!anonimizzato && (
        <RiepilogoCliente
          minorenne={isMinorenne(cliente.data_nascita)}
          daIncassare={daIncassare}
          iscrizione={isLoadingIscrizione ? undefined : iscrizioneAttiva}
          certificato={{ stato: statoCert, scadenza: scadenzaCert }}
          abbonamenti={
            isLoadingAbbonamenti
              ? null
              : {
                  numero: abbonamentiAttivi.length,
                  prossimaScadenza: abbonamentiAttivi.map((a) => a.data_scadenza).sort()[0] ?? null,
                }
          }
          onVediVoci={() => setShowDaIncassare(true)}
        />
      )}

      {/* Colonna operativa a sinistra, dati di riferimento a destra */}
      <div className="grid gap-6 items-start min-[1200px]:grid-cols-[minmax(0,1fr)_288px]">
        <div className="space-y-6 min-w-0">
          <SezioneIscrizione
            isLoading={isLoadingIscrizione}
            attiva={iscrizioneAttiva}
            storico={storicoIscrizioni.filter((i) => i.id !== iscrizioneAttiva?.id)}
            nomeTipo={nomeTipoIscrizione}
            anonimizzato={anonimizzato}
            onAssegna={() => setShowAssegnaIscrizione(true)}
            voci={vociIscrizione}
            vociStorico={(i) => vociPagamento('iscrizione', i)}
            date={dateIscrizione}
            salvataggioDate={isSavingDate}
            onDate={setDateIscrizione}
            onSalvaDate={() => void handleSalvaDateIscrizione()}
          />
          <SezioneAbbonamenti
            isLoading={isLoadingAbbonamenti}
            attivi={abbonamentiAttivi}
            storico={abbonamenti.filter((a) => a.stato !== 'attivo')}
            tipo={tipoAbbonamento}
            nomeTipo={nomeTipoAbbonamento}
            fineIscrizione={isLoadingIscrizione ? undefined : (iscrizioneAttiva?.data_scadenza ?? null)}
            anonimizzato={anonimizzato}
            onAssegna={() => setShowAssegnaAbbonamento(true)}
            voci={vociAbbonamento}
            vociStorico={(a) => vociPagamento('abbonamento', a)}
          />
          <SezioneRicevute
            isLoading={isLoadingRicevute}
            ricevute={ricevute}
            anonimizzato={anonimizzato}
            pdfInCorso={pdfLoadingId}
            pdfErrore={pdfErrorId}
            onVisualizza={(r) => void conPdf(r, apriPdfBase64)}
            onScarica={(r) => void conPdf(r, (b) => scaricaPdfBase64(b, `ricevuta-${numeroRicevuta(r)}.pdf`))}
            onAnnulla={setAnnullaRicevutaTarget}
            onVediTutte={() => onVediRicevute(cliente)}
          />
        </div>

        <div className="space-y-6 min-w-0">
          <SezioneCertificato
            certificato={certCorrente}
            stato={statoCert}
            anonimizzato={anonimizzato}
            onAggiorna={() => setShowCertModal(true)}
            onRimuovi={() => setShowRimuoviCert(true)}
          />
          <SezioneAnagrafica
            cliente={cliente}
            tutelati={tutelati}
            onOpenCliente={onOpenCliente}
            onCollegaTutore={() => setShowEditModal(true)}
          />
        </div>
      </div>

      <DaIncassareDialog
        isOpen={showDaIncassare}
        voci={sospesi}
        totale={totaleSospesi}
        onClose={() => setShowDaIncassare(false)}
        onPagamento={(voce, stato) => salvaPagamento(voce.tipo, voce.id, stato)}
      />

      {/* Modal modifica cliente */}
      <Modal
        senzaPulsanteChiudi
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

      {/* Modal aggiungi / aggiorna certificato */}
      <Modal
        senzaPulsanteChiudi
        isOpen={showCertModal}
        onClose={() => setShowCertModal(false)}
        title={t(certCorrente ? 'clienti.certificato.form_titolo' : 'clienti.certificato.form_titolo_aggiungi')}
      >
        <CertificatoForm
          clienteId={cliente.id}
          onSuccess={handleCertSuccess}
          onCancel={() => setShowCertModal(false)}
        />
      </Modal>

      <ConfirmDialog
        isOpen={showRimuoviCert}
        onClose={chiudiRimuoviCert}
        onConfirm={() => void handleRimuoviCert()}
        title={t('clienti.certificato.rimuovi_titolo')}
        message={
          certCorrente
            ? t('clienti.certificato.rimuovi_messaggio', {
                tipo: t(`clienti.certificato.tipo_${certCorrente.tipo}`).toLowerCase(),
                data: formatData(certCorrente.data_scadenza),
              })
            : ''
        }
        confirmLabel={t('clienti.certificato.rimuovi')}
        variant="danger"
        isLoading={isRimuovendoCert}
        errorMessage={erroreRimuoviCert ? t('clienti.certificato.errore_rimozione') : null}
      />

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
        senzaPulsanteChiudi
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
        senzaPulsanteChiudi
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
        senzaPulsanteChiudi
        isOpen={modificaDateAbbTarget !== null}
        onClose={() => setModificaDateAbbTarget(null)}
        title={t('abbonamenti.modifica_date')}
        isDirty={
          !!modificaDateAbbTarget &&
          (dateAbb.inizio !== modificaDateAbbTarget.data_inizio ||
            dateAbb.scadenza !== modificaDateAbbTarget.data_scadenza)
        }
      >
        <CampiDate
          inFinestra
          id="abb"
          etichettaInizio={t('abbonamenti.form.data_inizio')}
          etichettaScadenza={t('abbonamenti.form.data_scadenza')}
          valore={dateAbb}
          onChange={setDateAbb}
          salvataggio={isSavingDateAbb}
          onAnnulla={() => setModificaDateAbbTarget(null)}
          onSalva={() => void handleSalvaDateAbbonamento()}
        />
      </Modal>

      {/* Modal emetti ricevuta */}
      <Modal
        senzaPulsanteChiudi
        isOpen={showEmittiRicevuta}
        onClose={chiudiEmetti}
        title={t('ricevute.form.titolo')}
        maxWidth="max-w-2xl"
      >
        <EmittiRicevutaForm
          clienteId={clienteId}
          cliente={cliente}
          preselect={ricevutaPreselect}
          onSuccess={handleRicevutaCreata}
          onCancel={chiudiEmetti}
        />
      </Modal>

      {/* Dialog annulla ricevuta — invariante 5 */}
      <ConfirmDialog
        isOpen={annullaRicevutaTarget !== null}
        onClose={() => setAnnullaRicevutaTarget(null)}
        onConfirm={() => void handleAnnullaRicevuta()}
        title={t('ricevute.annulla_dialog.titolo')}
        message={annullaRicevutaTarget ? t('ricevute.annulla_dialog.messaggio', parametriAnnullamento(annullaRicevutaTarget)) : ''}
        confirmLabel={t('ricevute.annulla_dialog.conferma')}
        cancelLabel={t('ricevute.annulla_dialog.annulla')}
        variant="danger"
        isLoading={isAnnullandoRicevuta}
      />
    </div>
  )
}
