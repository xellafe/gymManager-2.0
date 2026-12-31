import React, { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import Icona from '../ui/Icona'
import MenuAzioni from '../ui/MenuAzioni'
import Modal from '../ui/Modal'
import PallinoColore from '../ui/PallinoColore'
import Section from '../ui/Section'
import Spinner from '../ui/Spinner'
import {
  alertErrorClass,
  tdCentroClass,
  tdClass,
  tdDestraClass,
  thCentroClass,
  theadClass,
  thClass,
  thDestraClass,
} from '../ui/form-classes'
import { formatValuta } from '../../utils/formato'

/** Ciò che i due cataloghi hanno in comune; categoria e colore solo gli abbonamenti. */
interface TipoCatalogo {
  id: number
  nome: string
  descrizione: string | null
  durata_mesi: number
  prezzo_default: number
  stato: 'attivo' | 'non_valido'
  assegnati_count: number
  categoria?: string | null
  colore?: string | null
}

interface TabellaTipiProps<T extends TipoCatalogo> {
  titolo: string
  sottotitolo?: string
  etichettaNuovo: string
  titoloFormNuovo: string
  titoloFormModifica: string
  /** Operazioni del catalogo: l'oggetto deve restare lo stesso tra un disegno e l'altro. */
  api: {
    list: (mostraNonValidi: boolean) => Promise<T[]>
    invalida: (id: number) => Promise<unknown>
    elimina: (id: number) => Promise<unknown>
  }
  renderForm: (tipo: T | undefined, onSuccess: (tipo: T) => void, onCancel: () => void) => React.ReactNode
  mostraNonValidi: boolean
  ricerca: string
  'data-testid': string
}

/** Un elenco del catalogo, con creazione, modifica, invalidazione ed eliminazione. */
export default function TabellaTipi<T extends TipoCatalogo>({
  titolo,
  sottotitolo,
  etichettaNuovo,
  titoloFormNuovo,
  titoloFormModifica,
  api,
  renderForm,
  mostraNonValidi,
  ricerca,
  'data-testid': dataTestId,
}: TabellaTipiProps<T>): React.JSX.Element {
  const { t } = useTranslation()
  const [tipi, setTipi] = useState<T[] | null>(null)
  const [loadError, setLoadError] = useState(false)

  const [showForm, setShowForm] = useState(false)
  const [editTarget, setEditTarget] = useState<T | undefined>(undefined)
  const [invalidaTarget, setInvalidaTarget] = useState<T | null>(null)
  const [eliminaTarget, setEliminaTarget] = useState<T | null>(null)
  const [isActioning, setIsActioning] = useState(false)
  const [eliminaError, setEliminaError] = useState<string | null>(null)
  const [invalidaError, setInvalidaError] = useState<string | null>(null)

  const loadTipi = useCallback(async (): Promise<void> => {
    setLoadError(false)
    try {
      setTipi(await api.list(mostraNonValidi))
    } catch {
      setLoadError(true)
    }
  }, [api, mostraNonValidi])

  useEffect(() => {
    void loadTipi()
  }, [loadTipi])

  function apriForm(tipo?: T): void {
    setEditTarget(tipo)
    setShowForm(true)
  }

  function handleFormSuccess(tipo: T): void {
    setShowForm(false)
    setTipi((prev) => {
      const elenco = prev ?? []
      return elenco.some((x) => x.id === tipo.id)
        ? elenco.map((x) => (x.id === tipo.id ? tipo : x))
        : [tipo, ...elenco]
    })
  }

  function chiudiInvalida(): void {
    setInvalidaTarget(null)
    setInvalidaError(null)
  }

  async function handleInvalida(): Promise<void> {
    if (!invalidaTarget) return
    setIsActioning(true)
    setInvalidaError(null)
    try {
      await api.invalida(invalidaTarget.id)
      setTipi((prev) =>
        (prev ?? []).map((x) => (x.id === invalidaTarget.id ? { ...x, stato: 'non_valido' } : x)),
      )
      setInvalidaTarget(null)
    } catch {
      setInvalidaError(t('common.error_generic'))
    } finally {
      setIsActioning(false)
    }
  }

  function chiudiElimina(): void {
    setEliminaTarget(null)
    setEliminaError(null)
  }

  async function handleElimina(): Promise<void> {
    if (!eliminaTarget) return
    setIsActioning(true)
    setEliminaError(null)
    try {
      await api.elimina(eliminaTarget.id)
      setTipi((prev) => (prev ?? []).filter((x) => x.id !== eliminaTarget.id))
      setEliminaTarget(null)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setEliminaError(msg.includes('TIPO_ASSEGNATO') ? t('catalogo.elimina_errore') : t('common.error_generic'))
    } finally {
      setIsActioning(false)
    }
  }

  const cercato = ricerca.trim().toLowerCase()
  const visibili = (tipi ?? []).filter(
    (x) => (mostraNonValidi || x.stato === 'attivo') && x.nome.toLowerCase().includes(cercato),
  )

  function contenuto(): React.ReactNode {
    if (loadError) {
      return (
        <div className="p-6">
          <div className={`${alertErrorClass} flex items-center justify-between gap-4`} role="alert">
            <span>{t('common.error_generic')}</span>
            <Button variant="secondary" size="sm" onClick={() => void loadTipi()}>
              {t('common.riprova')}
            </Button>
          </div>
        </div>
      )
    }
    if (tipi === null) return <Spinner className="justify-center py-12" />
    if (visibili.length === 0) {
      return <p className="px-6 py-10 text-center text-sm text-gray-600 dark:text-gray-400">{t('catalogo.nessun_tipo')}</p>
    }
    return (
      // Larghezze fisse: le colonne delle due tabelle restano allineate tra loro
      <table className="w-full table-fixed border-separate border-spacing-0">
        <caption className="sr-only">{titolo}</caption>
        <thead className={theadClass}>
          <tr>
            <th scope="col" className={`${thClass} w-[34%]`}>{t('catalogo.colonne.nome')}</th>
            <th scope="col" className={`${thClass} w-[12%]`}>{t('catalogo.colonne.durata')}</th>
            <th scope="col" className={`${thCentroClass} w-[14%]`}>{t('catalogo.colonne.prezzo')}</th>
            <th scope="col" className={`${thDestraClass} w-[17%]`}>{t('catalogo.colonne.assegnazioni')}</th>
            <th scope="col" className={`${thCentroClass} w-[14%]`}>{t('catalogo.colonne.stato')}</th>
            <th scope="col" className={`${thClass} w-[9%]`}>
              <span className="sr-only">{t('common.actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {visibili.map((tipo) => {
            const attivo = tipo.stato === 'attivo'
            return (
              <tr key={tipo.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                <td className={tdClass}>
                  <div className="flex items-center gap-2">
                    <PallinoColore colore={tipo.colore} />
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                      <p className="font-semibold">{tipo.nome}</p>
                      {tipo.categoria && <p className="text-gray-600 dark:text-gray-400">{tipo.categoria}</p>}
                      {tipo.descrizione && <p className="text-gray-600 dark:text-gray-400">{tipo.descrizione}</p>}
                    </div>
                  </div>
                </td>
                <td className={`${tdClass} tabular-nums`}>
                  {tipo.durata_mesi} {tipo.durata_mesi === 1 ? t('common.mese') : t('common.mesi')}
                </td>
                <td className={`${tdCentroClass} tabular-nums whitespace-nowrap`}>{formatValuta(tipo.prezzo_default)}</td>
                <td className={`${tdDestraClass} tabular-nums`}>{tipo.assegnati_count}</td>
                <td className={tdCentroClass}>
                  <Badge variant={attivo ? 'success' : 'neutral'}>
                    {attivo ? t('catalogo.stato.attivo') : t('catalogo.stato.non_valido')}
                  </Badge>
                </td>
                <td className={`${tdDestraClass} whitespace-nowrap`}>
                  <MenuAzioni
                    etichetta={t('common.azioni_per', { nome: tipo.nome })}
                    data-testid="btn-azioni-tipo"
                    voci={[
                      { label: t('catalogo.azioni.modifica'), onClick: () => apriForm(tipo) },
                      ...(attivo
                        ? [{ label: t('catalogo.azioni.invalida'), onClick: () => setInvalidaTarget(tipo) }]
                        : []),
                      {
                        label: t('catalogo.azioni.elimina'),
                        onClick: () => setEliminaTarget(tipo),
                        pericolosa: true,
                        // Invariante 4: con assegnazioni si può solo invalidare
                        disabled: tipo.assegnati_count > 0,
                        motivo: t('catalogo.elimina_non_consentito', { count: tipo.assegnati_count }),
                      },
                    ]}
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    )
  }

  return (
    <>
      <Section
        title={titolo}
        sottotitolo={sottotitolo}
        titoloGrande
        flush
        data-testid={dataTestId}
        actions={
          <Button onClick={() => apriForm()}>
            <Icona nome="plus" misura={16} />
            {etichettaNuovo}
          </Button>
        }
      >
        {contenuto()}
      </Section>

      <Modal
        senzaPulsanteChiudi
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title={editTarget ? titoloFormModifica : titoloFormNuovo}
      >
        {renderForm(editTarget, handleFormSuccess, () => setShowForm(false))}
      </Modal>

      <ConfirmDialog
        isOpen={invalidaTarget !== null}
        onClose={chiudiInvalida}
        onConfirm={() => void handleInvalida()}
        title={t('catalogo.invalida_conferma_titolo')}
        message={t('catalogo.invalida_conferma_msg')}
        confirmLabel={t('catalogo.azioni.invalida')}
        variant="danger"
        isLoading={isActioning}
        errorMessage={invalidaError}
      />

      <ConfirmDialog
        isOpen={eliminaTarget !== null}
        onClose={chiudiElimina}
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
