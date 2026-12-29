import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ClienteRow, ClientiFilters, TipoAbbonamentoRow } from '../../../types/shared'
import ClientList, { type MotivoVuoto } from '../components/clients/ClientList'
import ClientDetail from '../components/clients/ClientDetail'
import ClientForm from '../components/clients/ClientForm'
import ImportClientiDialog from '../components/clients/ImportClientiDialog'
import Modal from '../components/ui/Modal'
import Button from '../components/ui/Button'
import SearchInput from '../components/ui/SearchInput'
import Spinner from '../components/ui/Spinner'
import { alertErrorClass, selectBase } from '../components/ui/form-classes'

type View = 'list' | 'detail'

type StatoIscrizioneFilter = '' | 'attiva' | 'scaduta' | 'assente'
type StatoCertificatoFilter = '' | NonNullable<ClientiFilters['stato_certificato']>
type EtaFilter = '' | 'minorenne' | 'maggiorenne'

interface Filtri {
  iscrizione: StatoIscrizioneFilter
  certificato: StatoCertificatoFilter
  tipoAbbonamento: number | null
  eta: EtaFilter
}

const FILTRI_VUOTI: Filtri = { iscrizione: '', certificato: '', tipoAbbonamento: null, eta: '' }

function filtriDa(initial?: ClientiFilters): Filtri {
  return {
    iscrizione: initial?.stato_iscrizione ?? '',
    certificato: initial?.stato_certificato ?? '',
    tipoAbbonamento: initial?.tipo_abbonamento_id ?? null,
    eta: initial?.eta ?? '',
  }
}

function haFiltri(f: Filtri): boolean {
  return f.iscrizione !== '' || f.certificato !== '' || f.tipoAbbonamento !== null || f.eta !== ''
}

/** Codice fiscale (16 caratteri) o provvisorio (11 cifre): così lo si riconosce nel testo cercato. */
const SEMBRA_CF = /^([A-Z0-9]{16}|[0-9]{11})$/i

/**
 * Dal testo cercato ai campi del nuovo cliente. L'elenco mostra «Cognome Nome», quindi la prima
 * parola è il cognome e il resto il nome; un codice fiscale va nel suo campo.
 */
function precompilaDaRicerca(testo: string): { nome?: string; cognome?: string; codice_fiscale?: string } {
  const pulito = testo.trim()
  if (SEMBRA_CF.test(pulito)) return { codice_fiscale: pulito.toUpperCase() }
  const [cognome, ...nome] = pulito.split(/\s+/)
  return { cognome, nome: nome.join(' ') }
}

interface ClientsPageProps {
  initialFilter?: ClientiFilters
  onFilterConsumed?: () => void
  /** Se presente, la pagina si apre direttamente sulla scheda di questo cliente. */
  initialClienteId?: number
}

export default function ClientsPage({
  initialFilter,
  onFilterConsumed,
  initialClienteId,
}: ClientsPageProps): React.JSX.Element {
  const { t } = useTranslation()

  const [view, setView] = useState<View>(initialClienteId !== undefined ? 'detail' : 'list')
  const [clienti, setClienti] = useState<ClienteRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [caricatoAlmenoUnaVolta, setCaricatoAlmenoUnaVolta] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [selectedClienteId, setSelectedClienteId] = useState<number | null>(initialClienteId ?? null)
  const [showNewModal, setShowNewModal] = useState(false)
  const [precompila, setPrecompila] = useState<ReturnType<typeof precompilaDaRicerca> | undefined>()
  const [showImportModal, setShowImportModal] = useState(false)
  // Testo nel campo (subito) e testo applicato all'elenco (dopo la pausa di digitazione).
  // Vivono qui e non nell'elenco: tornando dalla scheda, campo e risultati restano coerenti.
  const [ricerca, setRicerca] = useState('')
  const [ricercaApplicata, setRicercaApplicata] = useState('')
  // Il filtro che arriva dalla dashboard imposta i menu visibili, così si vede e si può togliere
  const [filtri, setFiltri] = useState<Filtri>(() => filtriDa(initialFilter))
  const [totaleClienti, setTotaleClienti] = useState<number | null>(null)
  const [tipiAbbonamento, setTipiAbbonamento] = useState<TipoAbbonamentoRow[]>([])
  const [tipiNonDisponibili, setTipiNonDisponibili] = useState(false)
  const prevInitialFilterRef = useRef<ClientiFilters | undefined>(initialFilter)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Scarta le risposte arrivate fuori ordine (es. digitazione veloce)
  const richiestaRef = useRef(0)

  const loadClienti = useCallback(async (search: string, f: Filtri): Promise<void> => {
    const richiesta = ++richiestaRef.current
    setIsLoading(true)
    setLoadError(false)
    try {
      const filters: ClientiFilters = {
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(f.iscrizione ? { stato_iscrizione: f.iscrizione } : {}),
        ...(f.certificato ? { stato_certificato: f.certificato } : {}),
        ...(f.tipoAbbonamento != null ? { tipo_abbonamento_id: f.tipoAbbonamento } : {}),
        ...(f.eta ? { eta: f.eta } : {}),
      }
      const hasFilters = Object.keys(filters).length > 0
      const [data, totale] = await Promise.all([
        window.api.clienti.list(hasFilters ? filters : undefined),
        window.api.clienti.count().catch(() => null),
      ])
      if (richiesta !== richiestaRef.current) return
      setClienti(data)
      setTotaleClienti(totale)
      setCaricatoAlmenoUnaVolta(true)
    } catch {
      if (richiesta !== richiestaRef.current) return
      // Niente righe vecchie sotto l'errore: non rispecchierebbero ricerca e filtri attuali
      setClienti([])
      setLoadError(true)
    } finally {
      if (richiesta === richiestaRef.current) setIsLoading(false)
    }
  }, [])

  // Carica i tipi abbonamento al mount per il filtro
  useEffect(() => {
    window.api.catalogo.tipiAbbonamento
      .list(false)
      .then((tipi) => setTipiAbbonamento(tipi))
      .catch(() => setTipiNonDisponibili(true))
  }, [])

  // Nuovo filtro dalla dashboard: sostituisce ricerca e filtri correnti
  useEffect(() => {
    if (initialFilter !== prevInitialFilterRef.current) {
      prevInitialFilterRef.current = initialFilter
      const nuovi = filtriDa(initialFilter)
      setRicerca('')
      setRicercaApplicata('')
      setFiltri(nuovi)
      void loadClienti('', nuovi)
      onFilterConsumed?.()
    }
  }, [initialFilter, loadClienti, onFilterConsumed])

  // Caricamento al mount
  useEffect(() => {
    void loadClienti('', filtri)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function ricarica(): void {
    void loadClienti(ricercaApplicata, filtri)
  }

  function applicaRicerca(testo: string): void {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    setRicercaApplicata(testo)
    void loadClienti(testo, filtri)
  }

  function handleRicercaChange(testo: string): void {
    setRicerca(testo)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => applicaRicerca(testo), 300)
  }

  function azzeraRicerca(): void {
    setRicerca('')
    applicaRicerca('')
  }

  function cambiaFiltri(parziale: Partial<Filtri>): void {
    const nuovi = { ...filtri, ...parziale }
    setFiltri(nuovi)
    void loadClienti(ricercaApplicata, nuovi)
  }

  function azzeraFiltri(): void {
    setFiltri(FILTRI_VUOTI)
    void loadClienti(ricercaApplicata, FILTRI_VUOTI)
  }

  function apriNuovoCliente(conRicerca = false): void {
    setPrecompila(conRicerca ? precompilaDaRicerca(ricercaApplicata) : undefined)
    setShowNewModal(true)
  }

  function handleSelectCliente(cliente: ClienteRow): void {
    setSelectedClienteId(cliente.id)
    setView('detail')
  }

  function handleBack(): void {
    setSelectedClienteId(null)
    setView('list')
  }

  function handleNewSuccess(cliente: ClienteRow): void {
    setShowNewModal(false)
    ricarica()
    // Naviga subito al dettaglio del cliente appena creato
    setSelectedClienteId(cliente.id)
    setView('detail')
  }

  // ── Vista dettaglio ───────────────────────────────────────────────────────

  if (view === 'detail' && selectedClienteId !== null) {
    return (
      <ClientDetail
        key={selectedClienteId}
        clienteId={selectedClienteId}
        onBack={handleBack}
        onClienteUpdated={ricarica}
        onOpenCliente={setSelectedClienteId}
      />
    )
  }

  // ── Vista lista ───────────────────────────────────────────────────────────

  const filtriAttivi = haFiltri(filtri)
  const ricercaAttiva = ricercaApplicata.trim() !== ''
  const motivoVuoto: MotivoVuoto = ricercaAttiva
    ? 'ricerca'
    : filtriAttivi
      ? 'filtri'
      : 'nessun_cliente'
  const primoCaricamento = isLoading && !caricatoAlmenoUnaVolta

  // Un filtro impostato si distingue dagli altri: bordo e testo del colore primario.
  // Lo sfondo resta pieno: il menu nativo eredita lo sfondo del campo, e uno semitrasparente
  // in modalità scura lo renderebbe chiaro e illeggibile.
  const selectFiltro = (attivo: boolean): string =>
    [
      selectBase,
      'w-full',
      attivo
        ? 'border-primary-500 dark:border-primary-400 ring-1 ring-primary-500 dark:ring-primary-400 bg-primary-50 dark:bg-gray-800 text-primary-800 dark:text-primary-200 font-medium'
        : '',
    ].join(' ')
  const etichettaFiltro = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5'

  return (
    <div className="space-y-5">
      {/* Ricerca e azioni: il titolo "Clienti" è già nella testata della shell */}
      <div className="flex items-center gap-3">
        <SearchInput
          value={ricerca}
          onChange={handleRicercaChange}
          placeholder={t('clienti.cerca')}
          label={t('clienti.cerca_etichetta')}
          grande
          // La ricerca è il motivo per cui si apre la pagina: il cursore parte già lì
          autoFocus
          className="flex-1 max-w-2xl"
          data-testid="clienti-ricerca"
        />
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="ghost"
            data-testid="btn-importa-csv"
            onClick={() => setShowImportModal(true)}
          >
            {t('clienti.import.pulsante')}
          </Button>
          <Button
            variant="primary"
            size="lg"
            data-testid="btn-nuovo-cliente"
            onClick={() => apriNuovoCliente()}
          >
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            {t('clienti.nuovo')}
          </Button>
        </div>
      </div>

      {/* Filtri: sempre visibili sotto la ricerca */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-44">
          <label htmlFor="filtro-stato-iscrizione" className={etichettaFiltro}>
            {t('clienti.filtri.stato_iscrizione')}
          </label>
          <select
            id="filtro-stato-iscrizione"
            value={filtri.iscrizione}
            onChange={(e) => cambiaFiltri({ iscrizione: e.target.value as StatoIscrizioneFilter })}
            className={selectFiltro(filtri.iscrizione !== '')}
          >
            <option value="">{t('clienti.filtri.tutti')}</option>
            <option value="attiva">{t('clienti.filtri.iscrizione_attiva')}</option>
            <option value="scaduta">{t('clienti.filtri.iscrizione_scaduta')}</option>
            <option value="assente">{t('clienti.filtri.iscrizione_assente')}</option>
          </select>
        </div>

        <div className="w-56">
          <label htmlFor="filtro-stato-certificato" className={etichettaFiltro}>
            {t('clienti.filtri.certificato')}
          </label>
          <select
            id="filtro-stato-certificato"
            value={filtri.certificato}
            onChange={(e) => cambiaFiltri({ certificato: e.target.value as StatoCertificatoFilter })}
            className={selectFiltro(filtri.certificato !== '')}
          >
            <option value="">{t('clienti.filtri.tutti')}</option>
            <option value="valido">{t('clienti.filtri.cert_valido')}</option>
            <option value="in_scadenza">{t('clienti.filtri.cert_in_scadenza')}</option>
            <option value="scaduto">{t('clienti.filtri.cert_scaduto')}</option>
            <option value="mancante">{t('clienti.filtri.cert_mancante')}</option>
            <option value="da_gestire">{t('clienti.filtri.cert_da_gestire')}</option>
          </select>
        </div>

        <div className="w-52">
          <label htmlFor="filtro-tipo-abbonamento" className={etichettaFiltro}>
            {t('clienti.filtri.tipo_abbonamento')}
          </label>
          <select
            id="filtro-tipo-abbonamento"
            value={filtri.tipoAbbonamento != null ? String(filtri.tipoAbbonamento) : ''}
            onChange={(e) =>
              cambiaFiltri({ tipoAbbonamento: e.target.value ? Number(e.target.value) : null })
            }
            disabled={tipiNonDisponibili}
            aria-describedby={tipiNonDisponibili ? 'filtro-tipo-abbonamento-nota' : undefined}
            className={selectFiltro(filtri.tipoAbbonamento !== null)}
          >
            <option value="">{t('clienti.filtri.tutti')}</option>
            {tipiAbbonamento.map((tipo) => (
              <option key={tipo.id} value={String(tipo.id)}>
                {tipo.nome}
              </option>
            ))}
          </select>
        </div>

        <div className="w-40">
          <label htmlFor="filtro-eta" className={etichettaFiltro}>
            {t('clienti.filtri.eta')}
          </label>
          <select
            id="filtro-eta"
            value={filtri.eta}
            onChange={(e) => cambiaFiltri({ eta: e.target.value as EtaFilter })}
            className={selectFiltro(filtri.eta !== '')}
          >
            <option value="">{t('clienti.filtri.tutti')}</option>
            <option value="minorenne">{t('clienti.filtri.eta_minorenni')}</option>
            <option value="maggiorenne">{t('clienti.filtri.eta_maggiorenni')}</option>
          </select>
        </div>

        {filtriAttivi && (
          <Button variant="ghost" onClick={azzeraFiltri} data-testid="btn-azzera-filtri">
            {t('clienti.filtri.azzera')}
          </Button>
        )}
      </div>
      {tipiNonDisponibili && (
        <p id="filtro-tipo-abbonamento-nota" className="-mt-3 text-sm text-gray-600 dark:text-gray-400">
          {t('clienti.filtri.tipi_non_disponibili')}
        </p>
      )}

      {/* Conteggio: annunciato ai lettori di schermo quando cambia */}
      <div className="flex min-h-6 items-center gap-3" aria-live="polite">
        {!loadError && totaleClienti !== null && caricatoAlmenoUnaVolta && (
          <p className="text-sm text-gray-600 dark:text-gray-400" data-testid="clienti-conteggio">
            {clienti.length === totaleClienti
              ? t('clienti.conteggio_totale', { count: totaleClienti })
              : t('clienti.conteggio_filtrati', { count: clienti.length, totale: totaleClienti })}
          </p>
        )}
        {isLoading && caricatoAlmenoUnaVolta && (
          <Spinner label={t('clienti.aggiornamento')} className="text-sm" />
        )}
      </div>

      {loadError && !isLoading ? (
        <div
          className={`${alertErrorClass} flex items-center justify-between gap-3`}
          role="alert"
        >
          <span>{t('clienti.errore_caricamento')}</span>
          <Button variant="secondary" size="sm" onClick={ricarica}>
            {t('common.riprova')}
          </Button>
        </div>
      ) : (
        <ClientList
          clienti={clienti}
          isLoading={primoCaricamento}
          isUpdating={isLoading && caricatoAlmenoUnaVolta}
          motivoVuoto={motivoVuoto}
          ricerca={ricercaApplicata}
          onSelectCliente={handleSelectCliente}
          onNuovoCliente={() => apriNuovoCliente()}
          onCreaDaRicerca={() => apriNuovoCliente(true)}
          onImporta={() => setShowImportModal(true)}
          onAzzeraRicerca={azzeraRicerca}
          onAzzeraFiltri={azzeraFiltri}
        />
      )}

      {/* Modal nuovo cliente */}
      <Modal
        isOpen={showNewModal}
        onClose={() => setShowNewModal(false)}
        title={t('clienti.form.titolo_crea')}
        maxWidth="max-w-2xl"
      >
        <ClientForm
          mode="create"
          precompila={precompila}
          onSuccess={handleNewSuccess}
          onCancel={() => setShowNewModal(false)}
        />
      </Modal>

      {/* Modal import CSV */}
      <ImportClientiDialog
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImported={ricarica}
      />
    </div>
  )
}
