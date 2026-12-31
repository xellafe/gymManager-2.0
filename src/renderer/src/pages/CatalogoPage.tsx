import React, { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TipoIscrizioneRow, TipoAbbonamentoRow } from '../../../types/shared'
import Tooltip from '../components/ui/Tooltip'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import SearchInput from '../components/ui/SearchInput'
import Spinner from '../components/ui/Spinner'
import TipoIscrizioneForm from '../components/catalog/TipoIscrizioneForm'
import TipoAbbonamentoForm from '../components/catalog/TipoAbbonamentoForm'
import { formatValuta } from '../utils/formato'
import { theadClass, thClass, checkboxClass } from '../components/ui/form-classes'
import Icona from '../components/ui/Icona'

type Tab = 'iscrizioni' | 'abbonamenti'

// ── Componente lista tipi iscrizione ─────────────────────────────────────────

interface TipiIscrizioneTabProps {
  showNonValidi: boolean
  searchTipo: string
}

function TipiIscrizioneTab({ showNonValidi, searchTipo }: TipiIscrizioneTabProps): React.JSX.Element {
  const { t } = useTranslation()
  const [tipi, setTipi] = useState<TipoIscrizioneRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  // Modal form crea/modifica
  const [showForm, setShowForm] = useState(false)
  const [editTarget, setEditTarget] = useState<TipoIscrizioneRow | undefined>(undefined)

  // Dialog conferma invalida/elimina
  const [invalidaTarget, setInvalidaTarget] = useState<TipoIscrizioneRow | null>(null)
  const [eliminaTarget, setEliminaTarget] = useState<TipoIscrizioneRow | null>(null)
  const [isActioning, setIsActioning] = useState(false)
  const [eliminaError, setEliminaError] = useState<string | null>(null)

  const loadTipi = useCallback(async (): Promise<void> => {
    setIsLoading(true)
    setLoadError(false)
    try {
      const data = await window.api.catalogo.tipiIscrizione.list(showNonValidi)
      setTipi(data)
    } catch {
      setLoadError(true)
    } finally {
      setIsLoading(false)
    }
  }, [showNonValidi])

  useEffect(() => {
    void loadTipi()
  }, [loadTipi])

  function handleNuovo(): void {
    setEditTarget(undefined)
    setShowForm(true)
  }

  function handleModifica(tipo: TipoIscrizioneRow): void {
    setEditTarget(tipo)
    setShowForm(true)
  }

  function handleFormSuccess(tipo: TipoIscrizioneRow): void {
    setShowForm(false)
    setTipi((prev) => {
      const idx = prev.findIndex((t) => t.id === tipo.id)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = tipo
        return next
      }
      return [tipo, ...prev]
    })
  }

  async function handleInvalida(): Promise<void> {
    if (!invalidaTarget) return
    setIsActioning(true)
    try {
      await window.api.catalogo.tipiIscrizione.invalida(invalidaTarget.id)
      setTipi((prev) =>
        prev.map((t) => (t.id === invalidaTarget.id ? { ...t, stato: 'non_valido' } : t)),
      )
    } finally {
      setIsActioning(false)
      setInvalidaTarget(null)
    }
  }

  async function handleElimina(): Promise<void> {
    if (!eliminaTarget) return
    setIsActioning(true)
    setEliminaError(null)
    try {
      await window.api.catalogo.tipiIscrizione.delete(eliminaTarget.id)
      setTipi((prev) => prev.filter((t) => t.id !== eliminaTarget.id))
      setEliminaTarget(null)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setEliminaError(
        msg.includes('TIPO_ASSEGNATO') ? t('catalogo.elimina_errore') : t('common.error_generic'),
      )
    } finally {
      setIsActioning(false)
    }
  }

  if (isLoading) {
    return <Spinner className="justify-center py-12" />
  }

  if (loadError) {
    return (
      <div className="py-8 text-center">
        <p className="text-sm text-red-600 dark:text-red-400">{t('common.error_generic')}</p>
        <Button variant="ghost" className="mt-2" onClick={() => void loadTipi()}>
          {t('common.riprova')}
        </Button>
      </div>
    )
  }

  const filteredByStato = showNonValidi ? tipi : tipi.filter((t) => t.stato === 'attivo')
  const searchLower = searchTipo.trim().toLowerCase()
  const displayed = searchLower
    ? filteredByStato.filter((t) => t.nome.toLowerCase().includes(searchLower))
    : filteredByStato

  return (
    <>
      <div className="flex justify-end mb-4">
        <Button variant="primary" onClick={handleNuovo}>
          <Icona nome="plus" />
          {t('catalogo.nuovo_tipo_iscrizione')}
        </Button>
      </div>

      {displayed.length === 0 ? (
        <div className="text-center py-10 text-sm text-gray-500 dark:text-gray-400">
          {t('catalogo.nessun_tipo')}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <caption className="sr-only">{t('common.tabella_tipi_iscrizione')}</caption>
            <thead className={theadClass}>
              <tr>
                <th scope="col" className={thClass}>
                  {t('catalogo.colonne.nome')}
                </th>
                <th scope="col" className={thClass}>
                  {t('catalogo.colonne.durata')}
                </th>
                <th scope="col" className={`${thClass} text-right`}>
                  {t('catalogo.colonne.prezzo')}
                </th>
                <th scope="col" className={thClass}>
                  {t('catalogo.colonne.stato')}
                </th>
                <th scope="col" className={`${thClass} text-right`}>
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {displayed.map((tipo) => (
                <TipoIscrizioneRow
                  key={tipo.id}
                  tipo={tipo}
                  onModifica={() => handleModifica(tipo)}
                  onInvalida={() => setInvalidaTarget(tipo)}
                  onElimina={() => setEliminaTarget(tipo)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal form */}
      <Modal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title={
          editTarget
            ? t('catalogo.form.titolo_modifica_iscrizione')
            : t('catalogo.form.titolo_nuovo_iscrizione')
        }
      >
        <TipoIscrizioneForm
          initialData={editTarget}
          onSuccess={handleFormSuccess}
          onCancel={() => setShowForm(false)}
        />
      </Modal>

      {/* Dialog invalida */}
      <ConfirmDialog
        isOpen={invalidaTarget !== null}
        onClose={() => setInvalidaTarget(null)}
        onConfirm={() => void handleInvalida()}
        title={t('catalogo.invalida_conferma_titolo')}
        message={t('catalogo.invalida_conferma_msg')}
        confirmLabel={t('catalogo.azioni.invalida')}
        variant="danger"
        isLoading={isActioning}
      />

      {/* Dialog elimina */}
      <ConfirmDialog
        isOpen={eliminaTarget !== null}
        onClose={() => {
          setEliminaTarget(null)
          setEliminaError(null)
        }}
        onConfirm={() => void handleElimina()}
        title={t('catalogo.elimina_conferma_titolo')}
        message={t('catalogo.elimina_conferma_msg')}
        confirmLabel={t('catalogo.azioni.elimina')}
        variant="danger"
        isLoading={isActioning}
        errorMessage={eliminaError}
      />
    </>
  )
}

interface TipoIscrizioneRowProps {
  tipo: TipoIscrizioneRow
  onModifica: () => void
  onInvalida: () => void
  onElimina: () => void
}

function TipoIscrizioneRow({
  tipo,
  onModifica,
  onInvalida,
  onElimina,
}: TipoIscrizioneRowProps): React.JSX.Element {
  const { t } = useTranslation()
  const isAttivo = tipo.stato === 'attivo'
  // Resta raggiungibile da tastiera anche se non disponibile, così il suggerimento spiega il perché
  const inUso = tipo.assegnati_count > 0

  return (
    <tr className="bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
      <td className="px-4 py-3">
        <p className="font-medium text-gray-900 dark:text-gray-100">{tipo.nome}</p>
        {tipo.descrizione && (
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{tipo.descrizione}</p>
        )}
      </td>
      <td className="px-4 py-3 tabular-nums text-gray-700 dark:text-gray-300">
        {tipo.durata_mesi} {tipo.durata_mesi === 1 ? t('common.mese') : t('common.mesi')}
      </td>
      <td className="px-4 py-3 text-right tabular-nums text-gray-700 dark:text-gray-300">
        {formatValuta(tipo.prezzo_default)}
      </td>
      <td className="px-4 py-3">
        <Badge variant={isAttivo ? 'success' : 'neutral'}>
          {isAttivo ? t('catalogo.stato.attivo') : t('catalogo.stato.non_valido')}
        </Badge>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center justify-end gap-1">
          <Tooltip testo={t('catalogo.azioni.modifica')}>
            <button
              type="button"
              onClick={onModifica}
              className="p-2 rounded-md text-gray-500 hover:text-primary-600 dark:hover:text-primary-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <Icona nome="pencil" />
              <span className="sr-only">{t('catalogo.azioni.modifica')}</span>
            </button>
          </Tooltip>
          {isAttivo && (
            <Tooltip testo={t('catalogo.azioni.invalida')}>
              <button
                type="button"
                onClick={onInvalida}
                className="p-2 rounded-md text-gray-500 hover:text-yellow-600 dark:hover:text-yellow-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                <Icona nome="ban" />
                <span className="sr-only">{t('catalogo.azioni.invalida')}</span>
              </button>
            </Tooltip>
          )}
          <Tooltip
            testo={
              inUso
                ? t('catalogo.elimina_non_consentito', { count: tipo.assegnati_count })
                : t('catalogo.azioni.elimina')
            }
            descrive={inUso}
          >
            <button
              type="button"
              onClick={inUso ? undefined : onElimina}
              aria-disabled={inUso}
              className="p-2 rounded-md text-gray-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors aria-disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:hover:text-gray-500 aria-disabled:hover:bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <Icona nome="trash" />
              <span className="sr-only">{t('catalogo.azioni.elimina')}</span>
            </button>
          </Tooltip>
        </div>
      </td>
    </tr>
  )
}

// ── Componente lista tipi abbonamento ─────────────────────────────────────────

interface TipiAbbonamentoTabProps {
  showNonValidi: boolean
  searchTipo: string
}

function TipiAbbonamentoTab({ showNonValidi, searchTipo }: TipiAbbonamentoTabProps): React.JSX.Element {
  const { t } = useTranslation()
  const [tipi, setTipi] = useState<TipoAbbonamentoRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  const [showForm, setShowForm] = useState(false)
  const [editTarget, setEditTarget] = useState<TipoAbbonamentoRow | undefined>(undefined)
  const [invalidaTarget, setInvalidaTarget] = useState<TipoAbbonamentoRow | null>(null)
  const [eliminaTarget, setEliminaTarget] = useState<TipoAbbonamentoRow | null>(null)
  const [isActioning, setIsActioning] = useState(false)
  const [eliminaError, setEliminaError] = useState<string | null>(null)

  const loadTipi = useCallback(async (): Promise<void> => {
    setIsLoading(true)
    setLoadError(false)
    try {
      const data = await window.api.catalogo.tipiAbbonamento.list(showNonValidi)
      setTipi(data)
    } catch {
      setLoadError(true)
    } finally {
      setIsLoading(false)
    }
  }, [showNonValidi])

  useEffect(() => {
    void loadTipi()
  }, [loadTipi])

  function handleNuovo(): void {
    setEditTarget(undefined)
    setShowForm(true)
  }

  function handleModifica(tipo: TipoAbbonamentoRow): void {
    setEditTarget(tipo)
    setShowForm(true)
  }

  function handleFormSuccess(tipo: TipoAbbonamentoRow): void {
    setShowForm(false)
    setTipi((prev) => {
      const idx = prev.findIndex((t) => t.id === tipo.id)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = tipo
        return next
      }
      return [tipo, ...prev]
    })
  }

  async function handleInvalida(): Promise<void> {
    if (!invalidaTarget) return
    setIsActioning(true)
    try {
      await window.api.catalogo.tipiAbbonamento.invalida(invalidaTarget.id)
      setTipi((prev) =>
        prev.map((t) => (t.id === invalidaTarget.id ? { ...t, stato: 'non_valido' } : t)),
      )
    } finally {
      setIsActioning(false)
      setInvalidaTarget(null)
    }
  }

  async function handleElimina(): Promise<void> {
    if (!eliminaTarget) return
    setIsActioning(true)
    setEliminaError(null)
    try {
      await window.api.catalogo.tipiAbbonamento.delete(eliminaTarget.id)
      setTipi((prev) => prev.filter((t) => t.id !== eliminaTarget.id))
      setEliminaTarget(null)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setEliminaError(
        msg.includes('TIPO_ASSEGNATO') ? t('catalogo.elimina_errore') : t('common.error_generic'),
      )
    } finally {
      setIsActioning(false)
    }
  }

  if (isLoading) {
    return <Spinner className="justify-center py-12" />
  }

  if (loadError) {
    return (
      <div className="py-8 text-center">
        <p className="text-sm text-red-600 dark:text-red-400">{t('common.error_generic')}</p>
      </div>
    )
  }

  const filteredByStato = showNonValidi ? tipi : tipi.filter((t) => t.stato === 'attivo')
  const searchLower = searchTipo.trim().toLowerCase()
  const displayed = searchLower
    ? filteredByStato.filter((t) => t.nome.toLowerCase().includes(searchLower))
    : filteredByStato

  return (
    <>
      <div className="flex justify-end mb-4">
        <Button variant="primary" onClick={handleNuovo}>
          <Icona nome="plus" />
          {t('catalogo.nuovo_tipo_abbonamento')}
        </Button>
      </div>

      {displayed.length === 0 ? (
        <div className="text-center py-10 text-sm text-gray-500 dark:text-gray-400">
          {t('catalogo.nessun_tipo')}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <caption className="sr-only">{t('common.tabella_tipi_abbonamento')}</caption>
            <thead className={theadClass}>
              <tr>
                <th scope="col" className={thClass}>
                  {t('catalogo.colonne.nome')}
                </th>
                <th scope="col" className={thClass}>
                  {t('catalogo.colonne.categoria')}
                </th>
                <th scope="col" className={thClass}>
                  {t('catalogo.colonne.durata')}
                </th>
                <th scope="col" className={`${thClass} text-right`}>
                  {t('catalogo.colonne.prezzo')}
                </th>
                <th scope="col" className={thClass}>
                  {t('catalogo.colonne.stato')}
                </th>
                <th scope="col" className={`${thClass} text-right`}>
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {displayed.map((tipo) => (
                <TipoAbbonamentoRow
                  key={tipo.id}
                  tipo={tipo}
                  onModifica={() => handleModifica(tipo)}
                  onInvalida={() => setInvalidaTarget(tipo)}
                  onElimina={() => setEliminaTarget(tipo)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title={
          editTarget
            ? t('catalogo.form.titolo_modifica_abbonamento')
            : t('catalogo.form.titolo_nuovo_abbonamento')
        }
      >
        <TipoAbbonamentoForm
          initialData={editTarget}
          onSuccess={handleFormSuccess}
          onCancel={() => setShowForm(false)}
        />
      </Modal>

      <ConfirmDialog
        isOpen={invalidaTarget !== null}
        onClose={() => setInvalidaTarget(null)}
        onConfirm={() => void handleInvalida()}
        title={t('catalogo.invalida_conferma_titolo')}
        message={t('catalogo.invalida_conferma_msg')}
        confirmLabel={t('catalogo.azioni.invalida')}
        variant="danger"
        isLoading={isActioning}
      />

      <ConfirmDialog
        isOpen={eliminaTarget !== null}
        onClose={() => {
          setEliminaTarget(null)
          setEliminaError(null)
        }}
        onConfirm={() => void handleElimina()}
        title={t('catalogo.elimina_conferma_titolo')}
        message={t('catalogo.elimina_conferma_msg')}
        confirmLabel={t('catalogo.azioni.elimina')}
        variant="danger"
        isLoading={isActioning}
        errorMessage={eliminaError}
      />
    </>
  )
}

interface TipoAbbonamentoRowProps {
  tipo: TipoAbbonamentoRow
  onModifica: () => void
  onInvalida: () => void
  onElimina: () => void
}

function TipoAbbonamentoRow({
  tipo,
  onModifica,
  onInvalida,
  onElimina,
}: TipoAbbonamentoRowProps): React.JSX.Element {
  const { t } = useTranslation()
  const isAttivo = tipo.stato === 'attivo'
  // Resta raggiungibile da tastiera anche se non disponibile, così il suggerimento spiega il perché
  const inUso = tipo.assegnati_count > 0

  return (
    <tr className="bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-full shrink-0"
            style={{ backgroundColor: tipo.colore }}
            aria-hidden="true"
          />
          <div>
            <p className="font-medium text-gray-900 dark:text-gray-100">{tipo.nome}</p>
            {tipo.descrizione && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{tipo.descrizione}</p>
            )}
          </div>
        </div>
      </td>
      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
        {tipo.categoria ?? '—'}
      </td>
      <td className="px-4 py-3 tabular-nums text-gray-700 dark:text-gray-300">
        {tipo.durata_mesi} {tipo.durata_mesi === 1 ? t('common.mese') : t('common.mesi')}
      </td>
      <td className="px-4 py-3 text-right tabular-nums text-gray-700 dark:text-gray-300">
        {formatValuta(tipo.prezzo_default)}
      </td>
      <td className="px-4 py-3">
        <Badge variant={isAttivo ? 'success' : 'neutral'}>
          {isAttivo ? t('catalogo.stato.attivo') : t('catalogo.stato.non_valido')}
        </Badge>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center justify-end gap-1">
          <Tooltip testo={t('catalogo.azioni.modifica')}>
            <button
              type="button"
              onClick={onModifica}
              className="p-2 rounded-md text-gray-500 hover:text-primary-600 dark:hover:text-primary-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <Icona nome="pencil" />
              <span className="sr-only">{t('catalogo.azioni.modifica')}</span>
            </button>
          </Tooltip>
          {isAttivo && (
            <Tooltip testo={t('catalogo.azioni.invalida')}>
              <button
                type="button"
                onClick={onInvalida}
                className="p-2 rounded-md text-gray-500 hover:text-yellow-600 dark:hover:text-yellow-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                <Icona nome="ban" />
                <span className="sr-only">{t('catalogo.azioni.invalida')}</span>
              </button>
            </Tooltip>
          )}
          <Tooltip
            testo={
              inUso
                ? t('catalogo.elimina_non_consentito', { count: tipo.assegnati_count })
                : t('catalogo.azioni.elimina')
            }
            descrive={inUso}
          >
            <button
              type="button"
              onClick={inUso ? undefined : onElimina}
              aria-disabled={inUso}
              className="p-2 rounded-md text-gray-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors aria-disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:hover:text-gray-500 aria-disabled:hover:bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <Icona nome="trash" />
              <span className="sr-only">{t('catalogo.azioni.elimina')}</span>
            </button>
          </Tooltip>
        </div>
      </td>
    </tr>
  )
}

// ── Pagina principale ─────────────────────────────────────────────────────────

export default function CatalogoPage(): React.JSX.Element {
  const { t } = useTranslation()
  const [activeTab, setActiveTab] = useState<Tab>('iscrizioni')
  const [showNonValidi, setShowNonValidi] = useState(false)
  const [searchTipo, setSearchTipo] = useState('')

  const tabClass = (tab: Tab): string =>
    [
      'px-4 py-3 text-sm font-medium rounded-lg transition-colors',
      activeTab === tab
        ? 'bg-primary-600 text-white'
        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100',
    ].join(' ')

  return (
    <div className="space-y-6">
      {/* Barra tab + ricerca + toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('iscrizioni')}
            className={tabClass('iscrizioni')}
          >
            {t('catalogo.tab_iscrizioni')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('abbonamenti')}
            className={tabClass('abbonamenti')}
          >
            {t('catalogo.tab_abbonamenti')}
          </button>
        </div>

        <SearchInput
          value={searchTipo}
          onChange={setSearchTipo}
          placeholder={t('catalogo.cerca')}
          className="sm:w-64"
        />

        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 cursor-pointer sm:ml-auto">
          <input
            type="checkbox"
            checked={showNonValidi}
            onChange={(e) => setShowNonValidi(e.target.checked)}
            className={checkboxClass}
          />
          {t('catalogo.mostra_non_validi')}
        </label>
      </div>

      {/* Contenuto tab */}
      {activeTab === 'iscrizioni' ? (
        <TipiIscrizioneTab showNonValidi={showNonValidi} searchTipo={searchTipo} />
      ) : (
        <TipiAbbonamentoTab showNonValidi={showNonValidi} searchTipo={searchTipo} />
      )}
    </div>
  )
}
