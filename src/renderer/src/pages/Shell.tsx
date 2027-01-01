import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SettingsProvider } from '../context/SettingsContext'
import DashboardPage from './DashboardPage'
import ClientsPage from './ClientsPage'
import CatalogoPage from './CatalogoPage'
import ReceiptsPage, { type ReceiptsFilter } from './ReceiptsPage'
import SettingsPage from './SettingsPage'
import UpdateNotification from '../components/updater/UpdateNotification'
import UpdateCheckSnackbar from '../components/updater/UpdateCheckSnackbar'
import Sidebar, { type VoceSidebar } from '../components/Sidebar'
import ChangelogModal from '../components/ChangelogModal'
import GeneraChiaveDialog from '../components/sicurezza/GeneraChiaveDialog'
import type { ClienteRow, ClientiFilters, VoceChangelog } from '../../../types/shared'
import { periodoPredefinito } from '../components/dashboard/PeriodSelector'
import type { DashboardPeriodo } from '../components/dashboard/types'
import Icona from '../components/ui/Icona'
import { BarraTestata, TestataProvider } from '../components/ui/Testata'

type NavItem = 'dashboard' | 'clients' | 'catalog' | 'receipts' | 'settings'

export default function ShellPage(): React.JSX.Element {
  const { t } = useTranslation()
  const [activeNav, setActiveNav] = useState<NavItem>('dashboard')
  const [clientFilter, setClientFilter] = useState<ClientiFilters | undefined>(undefined)
  const [receiptsFilter, setReceiptsFilter] = useState<ReceiptsFilter | undefined>(undefined)
  // Cliente di cui mostrare le ricevute («Vedi tutte» nella sua scheda)
  const [receiptsCliente, setReceiptsCliente] = useState<ClienteRow | undefined>(undefined)
  // Cliente da aprire direttamente in scheda (drill-down dalla dashboard)
  const [clienteDaAprire, setClienteDaAprire] = useState<number | undefined>(undefined)
  // Periodo della dashboard: vive qui per non perderlo navigando tra le sezioni
  const [periodoDashboard, setPeriodoDashboard] = useState<DashboardPeriodo>(periodoPredefinito)
  const [novita, setNovita] = useState<VoceChangelog[]>([])
  const [novitaAperte, setNovitaAperte] = useState(false)
  const [novitaCaricate, setNovitaCaricate] = useState(false)
  const [invitoNecessario, setInvitoNecessario] = useState(false)
  const [invitoChiuso, setInvitoChiuso] = useState(false)

  // Novità non ancora viste: errori ignorati (nessun modale, riproverà al prossimo avvio)
  useEffect(() => {
    void window.api.changelog
      .getPending()
      .then((voci) => {
        if (voci.length > 0) {
          setNovita(voci)
          setNovitaAperte(true)
        }
      })
      .catch(() => {})
      .finally(() => setNovitaCaricate(true))
  }, [])

  // Invito a generare la chiave di recupero: a ogni montaggio finché non esiste
  useEffect(() => {
    void window.api.sicurezza
      .stato()
      .then((st) => setInvitoNecessario(!st.recuperoAttivo))
      .catch(() => {})
  }, [])

  function chiudiNovita(): void {
    setNovitaAperte(false)
    void window.api.changelog.markSeen().catch(() => {})
  }

  /** Gestisce la navigazione proveniente dalla Dashboard (drill-down). */
  function handleDashboardNavigate(section: string, params?: Record<string, unknown>): void {
    if (section === 'clients' && params) {
      setClienteDaAprire(undefined)
      const filtro = params.filtro as string | undefined
      if (filtro === 'iscrizione_attiva') {
        setClientFilter({ stato_iscrizione: 'attiva' })
        setActiveNav('clients')
      } else if (filtro === 'iscrizione_scaduta') {
        setClientFilter({ stato_iscrizione: 'scaduta' })
        setActiveNav('clients')
      } else if (filtro === 'certificato') {
        setClientFilter({ stato_certificato: 'da_gestire' })
        setActiveNav('clients')
      } else if (filtro === 'abbonamento' && params.tipoAbbonamentoId !== undefined) {
        setClientFilter({ tipo_abbonamento_id: params.tipoAbbonamentoId as number })
        setActiveNav('clients')
      } else if (typeof params.clienteId === 'number') {
        setClientFilter(undefined)
        setClienteDaAprire(params.clienteId)
        setActiveNav('clients')
      } else {
        setClientFilter(undefined)
        setActiveNav('clients')
      }
    } else if (section === 'receipts') {
      setReceiptsCliente(undefined)
      // Il drill-down può chiedere un periodo di emissione
      if (typeof params?.dal === 'string' && typeof params?.al === 'string') {
        setReceiptsFilter({ dal: params.dal, al: params.al })
      } else {
        setReceiptsFilter(undefined)
      }
      setActiveNav('receipts')
    } else {
      const validSections: NavItem[] = ['dashboard', 'clients', 'catalog', 'receipts', 'settings']
      if (validSections.includes(section as NavItem)) {
        setActiveNav(section as NavItem)
      }
    }
  }

  const vociPrincipali: VoceSidebar<NavItem>[] = [
    { id: 'dashboard', icon: <Icona nome="home" />, label: t('shell.nav.dashboard'), testId: 'nav-dashboard' },
    { id: 'clients', icon: <Icona nome="users" />, label: t('shell.nav.clients'), testId: 'nav-clienti' },
    { id: 'catalog', icon: <Icona nome="tags" />, label: t('shell.nav.catalog'), testId: 'nav-catalog' },
    { id: 'receipts', icon: <Icona nome="receipt" />, label: t('shell.nav.receipts'), testId: 'nav-receipts' },
  ]
  const vociInFondo: VoceSidebar<NavItem>[] = [
    { id: 'settings', icon: <Icona nome="settings" />, label: t('shell.nav.settings'), testId: 'nav-impostazioni' },
  ]

  function renderContent(): React.ReactNode {
    switch (activeNav) {
      case 'dashboard':
        return (
          <DashboardPage
            onNavigate={handleDashboardNavigate}
            periodo={periodoDashboard}
            onPeriodoChange={setPeriodoDashboard}
          />
        )
      case 'clients':
        return (
          <ClientsPage
            initialFilter={clientFilter}
            onFilterConsumed={() => setClientFilter(undefined)}
            initialClienteId={clienteDaAprire}
            onVediRicevute={(cliente) => {
              setReceiptsFilter(undefined)
              setReceiptsCliente(cliente)
              setActiveNav('receipts')
            }}
          />
        )
      case 'catalog':
        return <CatalogoPage />
      case 'receipts':
        {
        // Cambiando periodo o cliente di partenza la pagina si rimonta: i suoi filtri nascono da lì
        const periodo = receiptsFilter ? `${receiptsFilter.dal}_${receiptsFilter.al}` : 'tutte'
        return <ReceiptsPage key={`${periodo}_${receiptsCliente?.id ?? ''}`} initialFilter={receiptsFilter} initialCliente={receiptsCliente} onApriCliente={(clienteId) => handleDashboardNavigate('clients', { clienteId })} />
      }
      case 'settings':
        return <SettingsPage />
      default:
        return null
    }
  }

  return (
    <SettingsProvider>
    <div className="flex h-screen bg-canvas overflow-hidden">
      <Sidebar
        voci={vociPrincipali}
        vociInFondo={vociInFondo}
        attiva={activeNav}
        onSeleziona={(id) => {
          // Dalla barra laterale si apre sempre la vista piena, senza filtri residui
          if (id === 'clients') {
            setClientFilter(undefined)
            setClienteDaAprire(undefined)
          }
          if (id === 'receipts') {
            setReceiptsFilter(undefined)
            setReceiptsCliente(undefined)
          }
          setActiveNav(id)
        }}
      />

      {/* Area contenuto principale */}
      <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Titolo e azioni: le pagine li dichiarano, la barra li mostra */}
        <TestataProvider>
          <BarraTestata titolo={[...vociPrincipali, ...vociInFondo].find((n) => n.id === activeNav)?.label ?? ''} />

          {/* Corpo */}
          <div className="ambient-canvas flex-1 overflow-y-auto [scrollbar-gutter:stable] p-8 max-[1199px]:p-4">{renderContent()}</div>
        </TestataProvider>
      </main>

      {/* Notifica aggiornamento — overlay non invasivo posizionato in fondo */}
      <UpdateNotification />
      <UpdateCheckSnackbar />
      <ChangelogModal isOpen={novitaAperte} voci={novita} onClose={chiudiNovita} />
      <GeneraChiaveDialog
        isOpen={invitoNecessario && !invitoChiuso && novitaCaricate && !novitaAperte}
        variante="invito"
        onClose={() => setInvitoChiuso(true)}
      />
    </div>
    </SettingsProvider>
  )
}
