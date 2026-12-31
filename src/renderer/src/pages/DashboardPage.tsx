/**
 * DashboardPage — pagina iniziale: prima ciò che va gestito, poi l'andamento del periodo,
 * infine la situazione dei clienti. I widget visibili seguono settings.dashboard_widgets.
 *
 * Due caricamenti separati: la «situazione» (scadenze, da gestire, clienti, compleanni)
 * non dipende dal periodo; l'«andamento» sì, e solo lui si ricarica al cambio di periodo.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../context/SettingsContext'
import DaGestireWidget from '../components/dashboard/DaGestireWidget'
import ScadenzeWidget, { type FiltroScadenze } from '../components/dashboard/ScadenzeWidget'
import AndamentoWidget from '../components/dashboard/AndamentoWidget'
import ClientiAttiviWidget from '../components/dashboard/ClientiAttiviWidget'
import CompleanniBadge from '../components/dashboard/CompleanniBadge'
import VociDaIncassareDialog, { type VarianteVoci } from '../components/dashboard/VociDaIncassareDialog'
import { calcolaPeriodo } from '../components/dashboard/PeriodSelector'
import Button from '../components/ui/Button'
import Spinner from '../components/ui/Spinner'
import { alertErrorClass } from '../components/ui/form-classes'
import type {
  WidgetIndicatori,
  ClienteInScadenza,
  AbbonamentoPerTipo,
  IncassiPeriodo,
  NuoviTesseramenti,
  CompleannoDellaSett,
} from '../../../types/shared'
import type { DashboardPeriodo } from '../components/dashboard/types'

function toIso(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

interface Situazione {
  indicatori: WidgetIndicatori
  scadenze: ClienteInScadenza[]
  abbonamenti: AbbonamentoPerTipo[]
  compleanni: CompleannoDellaSett[]
}

interface Andamento {
  incassi: IncassiPeriodo
  nuoveIscrizioni: NuoviTesseramenti
}

interface DashboardPageProps {
  onNavigate: (section: string, params?: Record<string, unknown>) => void
  /** Periodo dell'andamento: lo conserva la shell, così non si perde cambiando sezione. */
  periodo: DashboardPeriodo
  onPeriodoChange: (periodo: DashboardPeriodo) => void
}

export default function DashboardPage({
  onNavigate,
  periodo,
  onPeriodoChange,
}: DashboardPageProps): React.JSX.Element {
  const { t, i18n } = useTranslation()
  const settings = useSettings()
  const giorniCert = settings.expiryWarningDaysCertificates
  const giorniIsc = settings.expiryWarningDaysMemberships
  const giorniAbb = settings.expiryWarningDaysSubscriptions

  const visibili = settings.dashboardWidgets
  const mostra = {
    daGestire: visibili.includes('indicatori'),
    scadenze: visibili.includes('scadenze'),
    incassi: visibili.includes('incassi'),
    iscrizioni: visibili.includes('tesseramenti'),
    abbonamenti: visibili.includes('abbonamenti'),
    compleanni: visibili.includes('compleanni'),
  }

  // I periodi relativi si ricalcolano su oggi: riaprendo l'app il giorno dopo "Questo mese" resta giusto
  const periodoEffettivo = periodo.tipo === 'personalizzato' ? periodo : calcolaPeriodo(periodo.tipo)
  const { dal, al } = periodoEffettivo

  const [situazione, setSituazione] = useState<Situazione | null>(null)
  const [andamento, setAndamento] = useState<Andamento | null>(null)
  const [errore, setErrore] = useState(false)
  const [aggiornataAlle, setAggiornataAlle] = useState<Date | null>(null)
  const [inAggiornamento, setInAggiornamento] = useState(false)
  const [andamentoInCaricamento, setAndamentoInCaricamento] = useState(false)
  const [filtroScadenze, setFiltroScadenze] = useState<FiltroScadenze>('tutte')
  // Elenco di voci aperto in finestra: le non pagate, o le pagate nel periodo senza ricevuta
  const [vociAperte, setVociAperte] = useState<VarianteVoci | null>(null)
  const scadenzeRef = useRef<HTMLDivElement>(null)
  // Scarta le risposte superate quando il periodo cambia più volte di fila
  const richiestaAndamento = useRef(0)

  const caricaSituazione = useCallback(async (): Promise<void> => {
    const oggiDate = new Date()
    const oggi = toIso(oggiDate)
    const fra6 = new Date(oggiDate)
    fra6.setDate(oggiDate.getDate() + 6)
    const [indicatori, scadenze, abbonamenti, compleanni] = await Promise.all([
      // dal/al servono solo a incassi_pagati, che qui non si usa: l'andamento ha la sua chiamata
      window.api.dashboard.indicatori({ oggi, giorniCert, giorniIsc, giorniAbb, dal: oggi, al: oggi }),
      window.api.dashboard.scadenze({ oggi, giorniCert, giorniIsc, giorniAbb }),
      window.api.dashboard.abbonamenti({ soloAttivi: true }),
      window.api.dashboard.compleanni({ dalGiorno: oggi, alGiorno: toIso(fra6) }),
    ])
    setSituazione({ indicatori, scadenze, abbonamenti, compleanni })
  }, [giorniCert, giorniIsc, giorniAbb])

  const caricaAndamento = useCallback(async (): Promise<void> => {
    const id = ++richiestaAndamento.current
    setAndamentoInCaricamento(true)
    try {
      const periodoApi = { dal, al }
      const [incassi, nuoveIscrizioni] = await Promise.all([
        window.api.dashboard.incassi({ periodo: periodoApi }),
        window.api.dashboard.tesseramenti({ periodo: periodoApi }),
      ])
      if (id === richiestaAndamento.current) setAndamento({ incassi, nuoveIscrizioni })
    } finally {
      if (id === richiestaAndamento.current) setAndamentoInCaricamento(false)
    }
  }, [dal, al])

  const aggiornaSituazione = useCallback(async (): Promise<void> => {
    setErrore(false)
    try {
      await caricaSituazione()
      setAggiornataAlle(new Date())
    } catch {
      setErrore(true)
    }
  }, [caricaSituazione])

  // Al montaggio e ai cambi di preavviso
  useEffect(() => {
    void aggiornaSituazione()
  }, [aggiornaSituazione])

  // Al montaggio e ai cambi di periodo: solo l'andamento
  useEffect(() => {
    caricaAndamento().catch(() => setErrore(true))
  }, [caricaAndamento])

  async function aggiornaTutto(): Promise<void> {
    setInAggiornamento(true)
    try {
      await Promise.all([aggiornaSituazione(), caricaAndamento().catch(() => setErrore(true))])
    } finally {
      setInAggiornamento(false)
    }
  }

  // ── Drill-down ────────────────────────────────────────────────────────────

  function apriCliente(clienteId: number): void {
    onNavigate('clients', { clienteId })
  }

  function mostraScadenze(filtro: FiltroScadenze): void {
    setFiltroScadenze(filtro)
    scadenzeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    // Il focus va sul primo filtro, così chi usa la tastiera prosegue dall'elenco
    scadenzeRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true })
  }

  const filtroDaScadenze = mostra.scadenze ? mostraScadenze : undefined

  // ── Rendering ─────────────────────────────────────────────────────────────

  if (situazione === null) {
    return (
      <div data-testid="dashboard" className="py-16 flex justify-center">
        {errore ? (
          <BannerErrore onRiprova={() => void aggiornaTutto()} />
        ) : (
          <Spinner size="md" />
        )}
      </div>
    )
  }

  const giorniFinestra = Math.max(giorniCert, giorniIsc, giorniAbb)
  const mostraAndamento = mostra.incassi || mostra.iscrizioni
  const mostraClienti = mostra.daGestire || mostra.abbonamenti

  return (
    <div data-testid="dashboard" className="space-y-6">
      {/* Il titolo "Dashboard" è già nella testata della shell */}
      <div className="flex flex-wrap items-center justify-end gap-4">
        {aggiornataAlle && (
          <p className="text-sm text-gray-600 dark:text-gray-300" aria-live="polite">
            {t('dashboard.stato.aggiornata_alle', {
              ora: aggiornataAlle.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' }),
            })}
          </p>
        )}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void aggiornaTutto()}
          disabled={inAggiornamento}
          data-testid="btn-aggiorna-dashboard"
        >
          {inAggiornamento ? <Spinner label={null} /> : null}
          {t('dashboard.stato.aggiorna')}
        </Button>
      </div>

      {errore && <BannerErrore onRiprova={() => void aggiornaTutto()} />}

      {/* Prima fascia: ciò che chiede un intervento */}
      {(mostra.daGestire || mostra.scadenze) && (
        <div className={mostra.daGestire && mostra.scadenze ? 'grid gap-6 lg:grid-cols-5 items-start' : ''}>
          {mostra.daGestire && (
            <div className="lg:col-span-2">
              <DaGestireWidget
                data={situazione.indicatori}
                giorniCert={giorniCert}
                giorniIsc={giorniIsc}
                giorniAbb={giorniAbb}
                onCertificatiScaduti={filtroDaScadenze && (() => filtroDaScadenze('certificato'))}
                onCertificatiInScadenza={filtroDaScadenze && (() => filtroDaScadenze('certificato'))}
                onIscrizioniInScadenza={filtroDaScadenze && (() => filtroDaScadenze('iscrizione'))}
                onAbbonamentiInScadenza={filtroDaScadenze && (() => filtroDaScadenze('abbonamento'))}
                onDaRinnovare={() => onNavigate('clients', { filtro: 'iscrizione_scaduta' })}
                onDaIncassare={() => setVociAperte('da_incassare')}
              />
            </div>
          )}
          {mostra.scadenze && (
            <div ref={scadenzeRef} className="lg:col-span-3 scroll-mt-4">
              <ScadenzeWidget
                voci={situazione.scadenze}
                filtro={filtroScadenze}
                onFiltroChange={setFiltroScadenze}
                giorniFinestra={giorniFinestra}
                onNavigateCliente={apriCliente}
              />
            </div>
          )}
        </div>
      )}

      {/* Seconda fascia: l'andamento del periodo scelto */}
      {mostraAndamento && (
        <AndamentoWidget
          periodo={periodoEffettivo}
          onPeriodoChange={onPeriodoChange}
          incassi={andamento?.incassi ?? null}
          nuoveIscrizioni={andamento?.nuoveIscrizioni ?? null}
          mostraIncassi={mostra.incassi}
          mostraIscrizioni={mostra.iscrizioni}
          inCaricamento={andamentoInCaricamento}
          onVediRicevute={() => onNavigate('receipts', { dal, al })}
          onVediSenzaRicevuta={() => setVociAperte('senza_ricevuta')}
        />
      )}

      {/* Terza fascia: la situazione dei clienti */}
      {(mostraClienti || mostra.compleanni) && (
        <div className={mostraClienti && mostra.compleanni ? 'grid gap-6 lg:grid-cols-2 items-start' : ''}>
          {mostraClienti && (
            <ClientiAttiviWidget
              clientiAttivi={mostra.daGestire ? situazione.indicatori.soci_attivi : null}
              abbonamenti={mostra.abbonamenti ? situazione.abbonamenti : null}
              onVediClienti={() => onNavigate('clients', { filtro: 'iscrizione_attiva' })}
              onVediPerTipo={(tipoId) => onNavigate('clients', { filtro: 'abbonamento', tipoAbbonamentoId: tipoId })}
            />
          )}
          {mostra.compleanni && (
            <CompleanniBadge clienti={situazione.compleanni} onNavigateCliente={apriCliente} />
          )}
        </div>
      )}

      <VociDaIncassareDialog
        isOpen={vociAperte !== null}
        variante={vociAperte ?? 'da_incassare'}
        periodo={periodoEffettivo}
        onClose={() => setVociAperte(null)}
        onApriCliente={(clienteId) => {
          setVociAperte(null)
          apriCliente(clienteId)
        }}
      />
    </div>
  )
}

function BannerErrore({ onRiprova }: { onRiprova: () => void }): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <div className={`${alertErrorClass} flex items-center justify-between gap-4`} role="alert">
      <span>{t('dashboard.stato.errore')}</span>
      <Button variant="secondary" size="sm" onClick={onRiprova}>
        {t('common.riprova')}
      </Button>
    </div>
  )
}
