import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ClienteRow, ClientiFilters, TipoAbbonamentoRow } from '../../../types/shared'
import ClientList from '../components/clients/ClientList'
import ClientDetail from '../components/clients/ClientDetail'
import ClientForm from '../components/clients/ClientForm'
import ImportClientiDialog from '../components/clients/ImportClientiDialog'
import Modal from '../components/ui/Modal'
import Button from '../components/ui/Button'
import { alertErrorClass, selectBase } from '../components/ui/form-classes'

type View = 'list' | 'detail'

type StatoIscrizioneFilter = '' | 'attiva' | 'scaduta' | 'assente'
type StatoCertificatoFilter = '' | 'valido' | 'in_scadenza' | 'scaduto' | 'da_gestire'
type EtaFilter = '' | 'minorenne' | 'maggiorenne'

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
  const [loadError, setLoadError] = useState(false)
  const [selectedClienteId, setSelectedClienteId] = useState<number | null>(initialClienteId ?? null)
  const [showNewModal, setShowNewModal] = useState(false)
  const [showImportModal, setShowImportModal] = useState(false)
  const [currentSearch, setCurrentSearch] = useState('')
  // Il filtro che arriva dalla dashboard imposta i menu visibili, così si vede e si può togliere
  const [filtroIscrizione, setFiltroIscrizione] = useState<StatoIscrizioneFilter>(initialFilter?.stato_iscrizione ?? '')
  const [filtroCertificato, setFiltroCertificato] = useState<StatoCertificatoFilter>(initialFilter?.stato_certificato ?? '')
  const [filtroTipoAbbonamento, setFiltroTipoAbbonamento] = useState<number | null>(initialFilter?.tipo_abbonamento_id ?? null)
  const [filtroEta, setFiltroEta] = useState<EtaFilter>(initialFilter?.eta ?? '')
  const [totaleClienti, setTotaleClienti] = useState<number | null>(null)
  const [tipiAbbonamento, setTipiAbbonamento] = useState<TipoAbbonamentoRow[]>([])
  const prevInitialFilterRef = useRef<ClientiFilters | undefined>(initialFilter)

  const loadClienti = useCallback(
    async (
      search: string,
      isc?: StatoIscrizioneFilter,
      cert?: StatoCertificatoFilter,
      tipoAbb?: number | null,
      eta?: EtaFilter,
    ): Promise<void> => {
      setIsLoading(true)
      setLoadError(false)
      try {
        const filters: ClientiFilters = {
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(isc ? { stato_iscrizione: isc as ClientiFilters['stato_iscrizione'] } : {}),
          ...(cert ? { stato_certificato: cert as ClientiFilters['stato_certificato'] } : {}),
          ...(tipoAbb != null ? { tipo_abbonamento_id: tipoAbb } : {}),
          ...(eta ? { eta } : {}),
        }
        const hasFilters = Object.keys(filters).length > 0
        const data = await window.api.clienti.list(hasFilters ? filters : undefined)
        setClienti(data)
        window.api.clienti
          .count()
          .then(setTotaleClienti)
          .catch(() => {
            // Silenzioso: la riga di conteggio non verrà aggiornata
          })
      } catch {
        setLoadError(true)
      } finally {
        setIsLoading(false)
      }
    },
    [],
  )

  // Carica i tipi abbonamento al mount per il filtro
  useEffect(() => {
    window.api.catalogo.tipiAbbonamento
      .list(false)
      .then((tipi) => setTipiAbbonamento(tipi))
      .catch(() => {
        // Silenzioso: il filtro non mostrerà le opzioni
      })
  }, [])

  // Caricamento iniziale o quando arriva un nuovo filtro dalla dashboard
  useEffect(() => {
    if (initialFilter !== prevInitialFilterRef.current) {
      prevInitialFilterRef.current = initialFilter
      const isc = initialFilter?.stato_iscrizione ?? ''
      const cert = initialFilter?.stato_certificato ?? ''
      const tipoAbb = initialFilter?.tipo_abbonamento_id ?? null
      const eta = initialFilter?.eta ?? ''
      setCurrentSearch('')
      setFiltroIscrizione(isc)
      setFiltroCertificato(cert)
      setFiltroTipoAbbonamento(tipoAbb)
      setFiltroEta(eta)
      void loadClienti('', isc, cert, tipoAbb, eta)
      onFilterConsumed?.()
    }
  }, [initialFilter, loadClienti, onFilterConsumed])

  // Caricamento al mount
  useEffect(() => {
    void loadClienti('', filtroIscrizione, filtroCertificato, filtroTipoAbbonamento, filtroEta)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function handleRefresh(search: string): void {
    setCurrentSearch(search)
    void loadClienti(search, filtroIscrizione, filtroCertificato, filtroTipoAbbonamento, filtroEta)
  }

  function handleFiltroIscrizioneChange(value: StatoIscrizioneFilter): void {
    setFiltroIscrizione(value)
    void loadClienti(currentSearch, value, filtroCertificato, filtroTipoAbbonamento, filtroEta)
  }

  function handleFiltroCertificatoChange(value: StatoCertificatoFilter): void {
    setFiltroCertificato(value)
    void loadClienti(currentSearch, filtroIscrizione, value, filtroTipoAbbonamento, filtroEta)
  }

  function handleFiltroTipoAbbonamentoChange(value: string): void {
    const tipo = value ? Number(value) : null
    setFiltroTipoAbbonamento(tipo)
    void loadClienti(currentSearch, filtroIscrizione, filtroCertificato, tipo, filtroEta)
  }

  function handleFiltroEtaChange(value: EtaFilter): void {
    setFiltroEta(value)
    void loadClienti(currentSearch, filtroIscrizione, filtroCertificato, filtroTipoAbbonamento, value)
  }

  function handleSelectCliente(cliente: ClienteRow): void {
    setSelectedClienteId(cliente.id)
    setView('detail')
  }

  function handleBack(): void {
    setSelectedClienteId(null)
    setView('list')
  }

  function handleClienteUpdated(): void {
    void loadClienti(currentSearch, filtroIscrizione, filtroCertificato, filtroTipoAbbonamento, filtroEta)
  }

  function handleNewSuccess(cliente: ClienteRow): void {
    setShowNewModal(false)
    void loadClienti(currentSearch, filtroIscrizione, filtroCertificato, filtroTipoAbbonamento, filtroEta)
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
        onClienteUpdated={handleClienteUpdated}
        onOpenCliente={setSelectedClienteId}
      />
    )
  }

  // ── Vista lista ───────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Azioni della pagina */}
      {/* Il titolo "Clienti" è già nella testata della shell */}
      <div className="flex items-center justify-end">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            data-testid="btn-importa-csv"
            onClick={() => setShowImportModal(true)}
          >
            {t('clienti.import.pulsante')}
          </Button>
          <Button
            variant="primary"
            data-testid="btn-nuovo-cliente"
            onClick={() => setShowNewModal(true)}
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

      {/* Filtri */}
      <div className="flex flex-wrap gap-3 items-end">
        {/* Stato iscrizione */}
        <div>
          <label
            htmlFor="filtro-stato-iscrizione"
            className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1"
          >
            {t('clienti.filtri.stato_iscrizione')}
          </label>
          <select
            id="filtro-stato-iscrizione"
            value={filtroIscrizione}
            onChange={(e) => handleFiltroIscrizioneChange(e.target.value as StatoIscrizioneFilter)}
            className={selectBase}
          >
            <option value="">{t('clienti.filtri.tutti')}</option>
            <option value="attiva">{t('clienti.filtri.iscrizione_attiva')}</option>
            <option value="scaduta">{t('clienti.filtri.iscrizione_scaduta')}</option>
            <option value="assente">{t('clienti.filtri.iscrizione_assente')}</option>
          </select>
        </div>

        {/* Stato certificato */}
        <div>
          <label
            htmlFor="filtro-stato-certificato"
            className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1"
          >
            {t('clienti.filtri.certificato')}
          </label>
          <select
            id="filtro-stato-certificato"
            value={filtroCertificato}
            onChange={(e) =>
              handleFiltroCertificatoChange(e.target.value as StatoCertificatoFilter)
            }
            className={selectBase}
          >
            <option value="">{t('clienti.filtri.tutti')}</option>
            <option value="valido">{t('clienti.filtri.cert_valido')}</option>
            <option value="in_scadenza">{t('clienti.filtri.cert_in_scadenza')}</option>
            <option value="scaduto">{t('clienti.filtri.cert_scaduto')}</option>
            <option value="da_gestire">{t('clienti.filtri.cert_da_gestire')}</option>
          </select>
        </div>

        {/* Tipo abbonamento */}
        <div>
          <label
            htmlFor="filtro-tipo-abbonamento"
            className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1"
          >
            {t('clienti.filtri.tipo_abbonamento')}
          </label>
          <select
            id="filtro-tipo-abbonamento"
            value={filtroTipoAbbonamento != null ? String(filtroTipoAbbonamento) : ''}
            onChange={(e) => handleFiltroTipoAbbonamentoChange(e.target.value)}
            className={selectBase}
          >
            <option value="">{t('clienti.filtri.tutti')}</option>
            {tipiAbbonamento.map((tipo) => (
              <option key={tipo.id} value={String(tipo.id)}>
                {tipo.nome}
              </option>
            ))}
          </select>
        </div>

        {/* Età */}
        <div>
          <label
            htmlFor="filtro-eta"
            className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1"
          >
            {t('clienti.filtri.eta')}
          </label>
          <select
            id="filtro-eta"
            value={filtroEta}
            onChange={(e) => handleFiltroEtaChange(e.target.value as EtaFilter)}
            className={selectBase}
          >
            <option value="">{t('clienti.filtri.tutti')}</option>
            <option value="minorenne">{t('clienti.filtri.eta_minorenni')}</option>
            <option value="maggiorenne">{t('clienti.filtri.eta_maggiorenni')}</option>
          </select>
        </div>
      </div>

      {/* Stato errore */}
      {loadError && !isLoading && (
        <div className={alertErrorClass} role="alert">
          {t('clienti.errore_caricamento')}
        </div>
      )}

      {totaleClienti !== null && !isLoading && (
        <p
          className="text-sm text-gray-500 dark:text-gray-400"
          data-testid="clienti-conteggio"
        >
          {clienti.length === totaleClienti
            ? t('clienti.conteggio_totale', { totale: totaleClienti })
            : t('clienti.conteggio_filtrati', { filtrati: clienti.length, totale: totaleClienti })}
        </p>
      )}

      {/* Lista clienti */}
      <ClientList
        clienti={clienti}
        isLoading={isLoading}
        onSelectCliente={handleSelectCliente}
        onRefresh={handleRefresh}
      />

      {/* Modal nuovo cliente */}
      <Modal
        isOpen={showNewModal}
        onClose={() => setShowNewModal(false)}
        title={t('clienti.form.titolo_crea')}
        maxWidth="max-w-2xl"
      >
        <ClientForm
          mode="create"
          onSuccess={handleNewSuccess}
          onCancel={() => setShowNewModal(false)}
        />
      </Modal>

      {/* Modal import CSV */}
      <ImportClientiDialog
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImported={() =>
          loadClienti(currentSearch, filtroIscrizione, filtroCertificato, filtroTipoAbbonamento, filtroEta)
        }
      />
    </div>
  )
}
