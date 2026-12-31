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
import { alertErrorClass, selectBase } from '../components/ui/form-classes'
import { AzioniTestata } from '../components/ui/Testata'
import Tendina from '../components/ui/Tendina'
import Icona from '../components/ui/Icona'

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
  /** «Vedi tutte» dalla scheda: apre le ricevute di quel cliente. */
  onVediRicevute: (cliente: ClienteRow) => void
}

export default function ClientsPage({
  initialFilter,
  onFilterConsumed,
  initialClienteId,
  onVediRicevute,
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
    // Nella scheda possono essere cambiate iscrizioni, abbonamenti o certificati
    ricarica()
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
        onVediRicevute={onVediRicevute}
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
      attivo
        ? 'border-primary-500 dark:border-primary-400 ring-1 ring-primary-500 dark:ring-primary-400 bg-primary-50 dark:bg-gray-800 text-primary-800 dark:text-primary-200 font-medium'
        : '',
    ].join(' ')

  const conteggio =
    totaleClienti === null || !caricatoAlmenoUnaVolta
      ? ''
      : clienti.length === totaleClienti
        ? t('clienti.conteggio_totale', { count: totaleClienti })
        : t('clienti.conteggio_filtrati', { count: clienti.length, totale: totaleClienti })

  return (
    <div className="space-y-6">
      <AzioniTestata>
        <Button data-testid="btn-importa-csv" onClick={() => setShowImportModal(true)}>
          {t('clienti.import.pulsante')}
        </Button>
        <Button variant="primary" data-testid="btn-nuovo-cliente" onClick={() => apriNuovoCliente()}>
          <Icona nome="plus" misura={16} />
          {t('clienti.nuovo')}
        </Button>
      </AzioniTestata>

      <div className="space-y-4">
        <SearchInput
          value={ricerca}
          onChange={handleRicercaChange}
          placeholder={t('clienti.cerca')}
          label={t('clienti.cerca_etichetta')}
          grande
          // La ricerca è il motivo per cui si apre la pagina: il cursore parte già lì
          autoFocus
          className="max-w-2xl"
          data-testid="clienti-ricerca"
        />

        {/* Filtri: sempre visibili sotto la ricerca */}
        <div className="flex flex-wrap items-center gap-2">
          <Tendina
            id="filtro-stato-iscrizione"
            etichettaInterna={t('clienti.filtri.stato_iscrizione')}
            value={filtri.iscrizione}
            onChange={(v) => cambiaFiltri({ iscrizione: v as StatoIscrizioneFilter })}
            className={selectFiltro(filtri.iscrizione !== '')}
            opzioni={[
              { value: '', label: t('clienti.filtri.tutti') },
              { value: 'attiva', label: t('clienti.filtri.iscrizione_attiva') },
              { value: 'scaduta', label: t('clienti.filtri.iscrizione_scaduta') },
              { value: 'assente', label: t('clienti.filtri.iscrizione_assente') },
            ]}
          />
          <Tendina
            id="filtro-stato-certificato"
            etichettaInterna={t('clienti.filtri.certificato')}
            value={filtri.certificato}
            onChange={(v) => cambiaFiltri({ certificato: v as StatoCertificatoFilter })}
            className={selectFiltro(filtri.certificato !== '')}
            opzioni={[
              { value: '', label: t('clienti.filtri.tutti') },
              { value: 'valido', label: t('clienti.filtri.cert_valido') },
              { value: 'in_scadenza', label: t('clienti.filtri.cert_in_scadenza') },
              { value: 'scaduto', label: t('clienti.filtri.cert_scaduto') },
              { value: 'mancante', label: t('clienti.filtri.cert_mancante') },
              { value: 'da_gestire', label: t('clienti.filtri.cert_da_gestire') },
            ]}
          />
          <Tendina
            id="filtro-tipo-abbonamento"
            etichettaInterna={t('clienti.filtri.tipo_abbonamento')}
            value={filtri.tipoAbbonamento != null ? String(filtri.tipoAbbonamento) : ''}
            onChange={(v) => cambiaFiltri({ tipoAbbonamento: v ? Number(v) : null })}
            disabled={tipiNonDisponibili}
            aria-describedby={tipiNonDisponibili ? 'filtro-tipo-abbonamento-nota' : undefined}
            className={selectFiltro(filtri.tipoAbbonamento !== null)}
            opzioni={[
              { value: '', label: t('clienti.filtri.tutti') },
              ...tipiAbbonamento.map((tipo) => ({ value: String(tipo.id), label: tipo.nome, colore: tipo.colore })),
            ]}
          />
          <Tendina
            id="filtro-eta"
            etichettaInterna={t('clienti.filtri.eta')}
            value={filtri.eta}
            onChange={(v) => cambiaFiltri({ eta: v as EtaFilter })}
            className={selectFiltro(filtri.eta !== '')}
            opzioni={[
              { value: '', label: t('clienti.filtri.tutti') },
              { value: 'minorenne', label: t('clienti.filtri.eta_minorenni') },
              { value: 'maggiorenne', label: t('clienti.filtri.eta_maggiorenni') },
            ]}
          />
          {filtriAttivi && (
            <Button variant="ghost" onClick={azzeraFiltri} data-testid="btn-azzera-filtri">
              {t('clienti.filtri.azzera')}
            </Button>
          )}
        </div>
        {tipiNonDisponibili && (
          <p id="filtro-tipo-abbonamento-nota" className="text-sm text-gray-600 dark:text-gray-400">
            {t('clienti.filtri.tipi_non_disponibili')}
          </p>
        )}
      </div>

      {loadError && !isLoading ? (
        <div
          className={`${alertErrorClass} flex items-center justify-between gap-4`}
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
          conteggio={conteggio}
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
        senzaPulsanteChiudi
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
