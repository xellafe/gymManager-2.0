/**
 * DashboardPage — pagina iniziale: il riepilogo del periodo, poi ciò che va gestito e le
 * scadenze, infine abbonamenti e compleanni. I widget visibili seguono settings.dashboard_widgets.
 *
 * Due caricamenti separati: la «situazione» (scadenze, da gestire, clienti, compleanni)
 * non dipende dal periodo; l'«andamento» sì, e solo lui si ricarica al cambio di periodo.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../context/SettingsContext'
import DaGestireWidget from '../components/dashboard/DaGestireWidget'
import ScadenzeWidget, { type FiltroScadenze } from '../components/dashboard/ScadenzeWidget'
import RiepilogoWidget from '../components/dashboard/RiepilogoWidget'
import AbbonamentiPerTipoWidget from '../components/dashboard/AbbonamentiPerTipoWidget'
import CompleanniBadge from '../components/dashboard/CompleanniBadge'
import VociDaIncassareDialog, { type VarianteVoci } from '../components/dashboard/VociDaIncassareDialog'
import { calcolaPeriodo } from '../components/dashboard/PeriodSelector'
import Button from '../components/ui/Button'
import Spinner from '../components/ui/Spinner'
import { AzioniTestata } from '../components/ui/Testata'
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
  /** Quante voci compongono il totale «da incassare». */
  vociDaIncassare: number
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
    const [indicatori, scadenze, abbonamenti, compleanni, voci] = await Promise.all([
      // dal/al servono solo a incassi_pagati, che qui non si usa: l'andamento ha la sua chiamata
      window.api.dashboard.indicatori({ oggi, giorniCert, giorniIsc, giorniAbb, dal: oggi, al: oggi }),
      window.api.dashboard.scadenze({ oggi, giorniCert, giorniIsc, giorniAbb }),
      window.api.dashboard.abbonamenti({ soloAttivi: true }),
      window.api.dashboard.compleanni({ dalGiorno: oggi, alGiorno: toIso(fra6) }),
      window.api.dashboard.vociDaIncassare(),
    ])
    setSituazione({ indicatori, scadenze, abbonamenti, compleanni, vociDaIncassare: voci.length })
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
  const mostraRiepilogo = mostra.abbonamenti || mostra.iscrizioni || mostra.incassi
  const nienteDaMostrare =
    !mostraRiepilogo && !mostra.daGestire && !mostra.scadenze && !mostra.compleanni
  const incassi = andamento?.incassi

  return (
    <div data-testid="dashboard" className="space-y-6">
      <AzioniTestata>
        <div className="flex items-center gap-2">
          {aggiornataAlle && (
            <p className="text-sm text-gray-600 dark:text-gray-400" aria-live="polite">
              {t('dashboard.stato.aggiornata_alle', {
                ora: aggiornataAlle.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' }),
              })}
            </p>
          )}
          <Button
            variant="secondary"
            onClick={() => void aggiornaTutto()}
            disabled={inAggiornamento}
            aria-busy={inAggiornamento}
            className="relative"
            data-testid="btn-aggiorna-dashboard"
          >
            {/* Lo spinner si sovrappone al testo: il pulsante non cambia larghezza */}
            <span className={inAggiornamento ? 'opacity-0' : ''}>{t('dashboard.stato.aggiorna')}</span>
            {inAggiornamento && (
              <span className="absolute inset-0 flex items-center justify-center">
                <Spinner label={null} />
              </span>
            )}
          </Button>
        </div>
      </AzioniTestata>

      {errore && <BannerErrore onRiprova={() => void aggiornaTutto()} />}

      {nienteDaMostrare && (
        <div className="card flex flex-col items-center gap-4 p-8 text-center">
          <p className="text-sm text-gray-600 dark:text-gray-400">{t('dashboard.nascosti.testo')}</p>
          <Button onClick={() => onNavigate('settings')}>{t('dashboard.nascosti.vai')}</Button>
        </div>
      )}

      {mostraRiepilogo && (
        <RiepilogoWidget
          periodo={periodoEffettivo}
          onPeriodoChange={onPeriodoChange}
          inCaricamento={andamentoInCaricamento}
          mostraClientiAttivi={mostra.abbonamenti}
          mostraNuoviIscritti={mostra.iscrizioni}
          mostraIncassi={mostra.incassi}
          clientiAttivi={situazione.indicatori.soci_attivi}
          nuoviIscritti={andamento?.nuoveIscrizioni.totale ?? null}
          daIncassare={situazione.indicatori.incassi_da_incassare}
          voci={situazione.vociDaIncassare}
          incassato={incassi?.incassato ?? null}
          ricevute={incassi?.ricevute_emesse ?? 0}
          senzaRicevuta={mostra.daGestire ? 0 : (incassi?.senza_ricevuta_voci ?? 0)}
          onVediSenzaRicevuta={() => setVociAperte('senza_ricevuta')}
          onVediClienti={() => onNavigate('clients', { filtro: 'iscrizione_attiva' })}
          onVediVoci={() => setVociAperte('da_incassare')}
          onVediRicevute={() => onNavigate('receipts', { dal, al })}
        />
      )}

      {(mostra.daGestire || mostra.scadenze) && (
        <div
          className={`grid items-start gap-6 ${
            mostra.daGestire && mostra.scadenze
              ? 'grid-cols-1 min-[1240px]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]'
              : 'grid-cols-1'
          }`}
        >
          {mostra.daGestire && (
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
              onDaIncassare={mostra.incassi ? undefined : () => setVociAperte('da_incassare')}
              senzaRicevuta={
                incassi ? { voci: incassi.senza_ricevuta_voci, totale: incassi.senza_ricevuta_totale } : null
              }
              inCaricamento={andamentoInCaricamento}
              onSenzaRicevuta={() => setVociAperte('senza_ricevuta')}
            />
          )}
          {mostra.scadenze && (
            <div ref={scadenzeRef} className="min-w-0 scroll-mt-4">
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

      {(mostra.abbonamenti || mostra.compleanni) && (
        <div
          className={`grid items-start gap-6 ${
            mostra.abbonamenti && mostra.compleanni
              ? 'grid-cols-1 min-[1240px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]'
              : 'grid-cols-1'
          }`}
        >
          {mostra.abbonamenti && (
            <AbbonamentiPerTipoWidget
              abbonamenti={situazione.abbonamenti}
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
