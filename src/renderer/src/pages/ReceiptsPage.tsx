import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ClienteRow, IncassiPeriodo, RicevutaRow } from '../../../types/shared'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import MenuAzioni from '../components/ui/MenuAzioni'
import Section from '../components/ui/Section'
import Spinner from '../components/ui/Spinner'
import CampoRicerca from '../components/ui/CampoRicerca'
import { formatData, formatValuta } from '../utils/formato'
import { apriPdfBase64, scaricaPdfBase64 } from '../utils/pdf'
import { codiceErrore } from '../utils/errori'
import { numeroRicevuta, parametriAnnullamento } from '../utils/ricevute'
import { formatNomeCliente } from '../utils/dominio'
import {
  alertErrorClass,
  linkClass,
  selectBase,
  tdCentroClass,
  tdClass,
  tdDestraClass,
  thCentroClass,
  theadClass,
  thClass,
} from '../components/ui/form-classes'
import Tendina from '../components/ui/Tendina'
import Icona from '../components/ui/Icona'
import Interruttore from '../components/ui/Interruttore'
import SearchInput from '../components/ui/SearchInput'
import { calcolaPeriodo } from '../components/dashboard/PeriodSelector'
import VociDaIncassareDialog from '../components/dashboard/VociDaIncassareDialog'

/** Periodo di emissione da mostrare (arriva dalla dashboard, "Vedi le ricevute"). */
export interface ReceiptsFilter {
  dal: string
  al: string
}

interface ReceiptsPageProps {
  initialFilter?: ReceiptsFilter
  /** Cliente su cui partire filtrati, con tutti gli anni (arriva dalla sua scheda). */
  initialCliente?: ClienteRow
  /** Apre la scheda di un cliente (dall'elenco dei pagamenti senza ricevuta). */
  onApriCliente?: (clienteId: number) => void
}

type FiltroAnno = number | 'tutti'
type FiltroStato = 'tutte' | 'emessa' | 'annullata'

/** La ricevuta corrisponde a quanto cercato? Numero esatto ("12" o "2026-12") o intestatario. */
function corrispondeRicerca(r: RicevutaRow, ricerca: string): boolean {
  const q = ricerca.trim().toLowerCase()
  if (!q) return true
  if (/^\d+$/.test(q)) return r.numero === Number(q)
  const numeroCompleto = /^(\d{4})\s*[-/]\s*(\d+)$/.exec(q)
  if (numeroCompleto) return r.anno === Number(numeroCompleto[1]) && r.numero === Number(numeroCompleto[2])
  const cognomeNome = `${r.intestatario_cognome} ${r.intestatario_nome}`.toLowerCase()
  const nomeCognome = `${r.intestatario_nome} ${r.intestatario_cognome}`.toLowerCase()
  return cognomeNome.includes(q) || nomeCognome.includes(q)
}

export default function ReceiptsPage({ initialFilter, initialCliente, onApriCliente }: ReceiptsPageProps = {}): React.JSX.Element {
  const { t } = useTranslation()
  const annoCorrente = new Date().getFullYear()

  // Tutte le ricevute dell'anno scelto: l'elenco le filtra qui, il riepilogo le conta tutte
  const [caricate, setCaricate] = useState<{ anno: FiltroAnno; righe: RicevutaRow[] } | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  // Filtri
  const [anni, setAnni] = useState<number[]>([annoCorrente])
  const [filtroAnno, setFiltroAnno] = useState<FiltroAnno>(initialFilter || initialCliente ? 'tutti' : annoCorrente)
  const [filtroStato, setFiltroStato] = useState<FiltroStato>('tutte')
  const [filtroSearch, setFiltroSearch] = useState('')
  // Anno del riepilogo: quello scelto dal menu. Scegliere un cliente allarga l'elenco, non il riepilogo
  const [annoRiepilogo, setAnnoRiepilogo] = useState<FiltroAnno>(initialCliente ? annoCorrente : filtroAnno)
  const [periodo, setPeriodo] = useState<ReceiptsFilter | null>(initialFilter ?? null)
  const [clienteSelezionato, setClienteSelezionato] = useState<ClienteRow | null>(initialCliente ?? null)
  const [clienteQuery, setClienteQuery] = useState('')
  const [clienteRisultati, setClienteRisultati] = useState<ClienteRow[]>([])

  // Annullamento
  const [annullaTarget, setAnnullaTarget] = useState<RicevutaRow | null>(null)
  const [isAnnullando, setIsAnnullando] = useState(false)
  const [annullaErrore, setAnnullaErrore] = useState<string | null>(null)

  // Pagamenti del mese in corso senza ricevuta (null finché non caricati o se non disponibili)
  const [meseCorrente] = useState(() => calcolaPeriodo('mese_corrente'))
  const [delMese, setDelMese] = useState<IncassiPeriodo | null>(null)
  const [vociAperte, setVociAperte] = useState(false)

  // PDF
  const [pdfLoading, setPdfLoading] = useState<number | null>(null)
  const [pdfErrore, setPdfErrore] = useState<string | null>(null)

  // Anni con ricevute; se l'anno corrente non ne ha, si parte dal più recente
  useEffect(() => {
    window.api.ricevute
      .anni()
      .then((result) => {
        const list = result.length > 0 ? result : [annoCorrente]
        setAnni(list)
        const esistente = (prev: FiltroAnno): FiltroAnno => (prev !== 'tutti' && !list.includes(prev) ? list[0] : prev)
        setFiltroAnno(esistente)
        setAnnoRiepilogo(esistente)
      })
      .catch(() => setAnni([annoCorrente]))
  }, [annoCorrente])

  // Suggerimenti cliente (clienti attivi: quelli anonimizzati si trovano con la ricerca per intestatario)
  useEffect(() => {
    if (clienteQuery.trim().length < 2) {
      setClienteRisultati([])
      return
    }
    void window.api.clienti
      .list({ search: clienteQuery.trim(), stato: 'attivo' })
      .then(setClienteRisultati)
      .catch(() => setClienteRisultati([]))
  }, [clienteQuery])

  // Scarta le risposte superate quando l'anno cambia più volte di fila
  const richiesta = useRef(0)

  const loadRicevute = useCallback(async (): Promise<void> => {
    const id = ++richiesta.current
    setIsLoading(true)
    setLoadError(false)
    try {
      const righe = await window.api.ricevute.list({ anno: filtroAnno === 'tutti' ? undefined : filtroAnno })
      if (id === richiesta.current) setCaricate({ anno: filtroAnno, righe })
    } catch {
      if (id === richiesta.current) setLoadError(true)
    } finally {
      if (id === richiesta.current) setIsLoading(false)
    }
  }, [filtroAnno])

  useEffect(() => {
    void loadRicevute()
  }, [loadRicevute])

  const loadDelMese = useCallback(async (): Promise<void> => {
    try {
      setDelMese(await window.api.dashboard.incassi({ periodo: { dal: meseCorrente.dal, al: meseCorrente.al } }))
    } catch {
      setDelMese(null)
    }
  }, [meseCorrente])

  useEffect(() => {
    void loadDelMese()
  }, [loadDelMese])

  const ricevuteFiltrate = (caricate?.righe ?? []).filter(
    (r) =>
      (filtroStato === 'tutte' || r.stato === filtroStato) &&
      (!clienteSelezionato || r.cliente_id === clienteSelezionato.id) &&
      corrispondeRicerca(r, filtroSearch) &&
      (!periodo || (r.data_emissione >= periodo.dal && r.data_emissione <= periodo.al)),
  )
  const sommaEmesse = (righe: RicevutaRow[]): number =>
    righe.filter((r) => r.stato === 'emessa').reduce((acc, r) => acc + r.totale, 0)

  // Filtri che restringono l'elenco oltre l'anno: decidono quale stato vuoto mostrare
  const filtriRestrittivi =
    filtroStato !== 'tutte' || filtroSearch.trim() !== '' || periodo !== null || clienteSelezionato !== null
  const filtriAttivi = filtriRestrittivi || filtroAnno !== (anni[0] ?? annoCorrente)

  function scegliAnno(anno: FiltroAnno): void {
    setFiltroAnno(anno)
    setAnnoRiepilogo(anno)
  }

  function azzeraFiltri(): void {
    scegliAnno(anni[0] ?? annoCorrente)
    setFiltroStato('tutte')
    setFiltroSearch('')
    setPeriodo(null)
    setClienteSelezionato(null)
    setClienteQuery('')
  }

  function selezionaCliente(c: ClienteRow): void {
    setClienteSelezionato(c)
    setClienteQuery('')
    setClienteRisultati([])
    // Per un cliente servono tutte le sue ricevute, non solo quelle di un anno
    setFiltroAnno('tutti')
  }

  async function conPdf(ricevuta: RicevutaRow, azione: (base64: string) => void): Promise<void> {
    setPdfLoading(ricevuta.id)
    setPdfErrore(null)
    try {
      azione(await window.api.pdf.genera({ ricevutaId: ricevuta.id }))
    } catch (err) {
      const messaggio =
        codiceErrore(err) === 'PDF_TROPPO_GRANDE' ? t('ricevute.errori.PDF_TROPPO_GRANDE') : t('ricevute.errore_pdf')
      setPdfErrore(`${numeroRicevuta(ricevuta)}: ${messaggio}`)
    } finally {
      setPdfLoading(null)
    }
  }

  function chiudiAnnulla(): void {
    setAnnullaTarget(null)
    setAnnullaErrore(null)
  }

  async function handleAnnulla(): Promise<void> {
    if (!annullaTarget) return
    setIsAnnullando(true)
    setAnnullaErrore(null)
    try {
      await window.api.ricevute.annulla(annullaTarget.id)
      chiudiAnnulla()
      // Si ricaricano elenco e riepilogo: le voci coperte tornano senza ricevuta
      await Promise.all([loadRicevute(), loadDelMese()])
    } catch (err) {
      setAnnullaErrore(
        codiceErrore(err) === 'RICEVUTA_GIA_ANNULLATA'
          ? t('ricevute.annulla_dialog.gia_annullata')
          : t('ricevute.annulla_dialog.errore'),
      )
    } finally {
      setIsAnnullando(false)
    }
  }

  // ── Rendering ─────────────────────────────────────────────────────────────

  function contenutoElenco(): React.ReactNode {
    if (caricate === null) {
      return loadError ? null : <Spinner className="justify-center py-16" size="md" />
    }
    if (ricevuteFiltrate.length === 0) {
      return (
        <div className="px-6 py-12 text-center space-y-2" data-testid="ricevute-vuoto">
          {filtriRestrittivi ? (
            <>
              <p className="text-sm text-gray-700 dark:text-gray-200">{t('ricevute.vuoto_filtri')}</p>
              <Button variant="secondary" size="sm" onClick={azzeraFiltri}>
                {t('ricevute.azzera_filtri')}
              </Button>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-gray-800 dark:text-gray-100">
                {filtroAnno === 'tutti' ? t('ricevute.vuoto_tutte') : t('ricevute.vuoto_anno', { anno: filtroAnno })}
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-300">{t('ricevute.vuoto_guida')}</p>
            </>
          )}
        </div>
      )
    }
    return (
      <div className={`transition-opacity ${isLoading ? 'opacity-60' : ''}`} aria-busy={isLoading}>
        <table className="w-full border-separate border-spacing-0">
          <caption className="sr-only">{t('common.tabella_ricevute')}</caption>
          <thead className={theadClass}>
            <tr>
              <th scope="col" className={thClass}>{t('ricevute.colonne.numero')}</th>
              <th scope="col" className={thClass}>{t('ricevute.colonne.data')}</th>
              <th scope="col" className={thClass}>{t('ricevute.colonne.cliente')}</th>
              <th scope="col" className={thClass}>{t('ricevute.colonne.metodo')}</th>
              <th scope="col" className={thCentroClass}>{t('ricevute.colonne.stato')}</th>
              <th scope="col" className={thCentroClass}>{t('ricevute.colonne.importo')}</th>
              <th scope="col" className={thClass}>
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {ricevuteFiltrate.map((r) => {
              const annullata = r.stato === 'annullata'
              const numero = numeroRicevuta(r)
              return (
                <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                  <td className={`${tdClass} tabular-nums font-semibold whitespace-nowrap`}>{numero}</td>
                  <td className={`${tdClass} tabular-nums whitespace-nowrap`}>{formatData(r.data_emissione)}</td>
                  <td className={`${tdClass} font-semibold [overflow-wrap:anywhere]`}>
                    {formatNomeCliente({ nome: r.intestatario_nome, cognome: r.intestatario_cognome })}
                  </td>
                  <td className={tdClass}>
                    {t(`iscrizioni.metodo.${r.metodo_pagamento}`, { defaultValue: r.metodo_pagamento })}
                  </td>
                  <td className={tdCentroClass}>
                    <Badge variant={annullata ? 'danger' : 'neutral'}>{t(`ricevute.stato.${r.stato}`)}</Badge>
                    {annullata && r.data_annullamento && (
                      <span className="mt-1 block text-gray-600 dark:text-gray-400 tabular-nums whitespace-nowrap">
                        {t('ricevute.stato.il_data', { data: formatData(r.data_annullamento) })}
                      </span>
                    )}
                  </td>
                  <td
                    className={`${tdCentroClass} tabular-nums whitespace-nowrap ${annullata ? 'line-through !text-gray-600 dark:!text-gray-400' : ''}`}
                  >
                    {formatValuta(r.totale)}
                  </td>
                  <td className={`${tdDestraClass} whitespace-nowrap`}>
                    {pdfLoading === r.id ? (
                      <Spinner label={null} className="justify-end" />
                    ) : (
                      <MenuAzioni
                        etichetta={t('ricevute.azioni_per', { numero })}
                        data-testid="btn-azioni-ricevuta-elenco"
                        voci={[
                          {
                            label: `${t('ricevute.azioni.visualizza')} ${t('common.apre_nuova_finestra')}`,
                            onClick: () => void conPdf(r, apriPdfBase64),
                          },
                          {
                            label: t('ricevute.azioni.scarica'),
                            onClick: () => void conPdf(r, (b) => scaricaPdfBase64(b, `ricevuta-${numero}.pdf`)),
                          },
                          ...(annullata
                            ? []
                            : [{ label: t('ricevute.azioni.annulla'), onClick: () => setAnnullaTarget(r), pericolosa: true }]),
                        ]}
                      />
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )
  }

  // Null finché le ricevute caricate non coprono l'anno del riepilogo
  const righeAnno =
    caricate && (caricate.anno === 'tutti' || caricate.anno === annoRiepilogo)
      ? caricate.righe.filter((r) => annoRiepilogo === 'tutti' || r.anno === annoRiepilogo)
      : null
  const emesse = righeAnno?.filter((r) => r.stato === 'emessa').length ?? 0
  const senzaRicevuta = delMese?.senza_ricevuta_voci ?? 0

  return (
    <div className="space-y-6">
      {/* Riepilogo: l'anno scelto, qualunque siano ricerca, cliente e stato */}
      <section
        aria-label={t('ricevute.riepilogo.titolo')}
        className="card-riepilogo grid grid-cols-3 gap-6 p-6 max-[1199px]:gap-4 max-[1199px]:p-4"
        data-testid="riepilogo-ricevute"
      >
        <Numero
          etichetta={
            annoRiepilogo === 'tutti'
              ? t('ricevute.riepilogo.totale')
              : t('ricevute.riepilogo.totale_anno', { anno: annoRiepilogo })
          }
          valore={righeAnno ? formatValuta(sommaEmesse(righeAnno)) : '—'}
        >
          {t('ricevute.riepilogo.annullate_escluse')}
        </Numero>
        <Numero etichetta={t('ricevute.riepilogo.emesse')} valore={righeAnno ? String(emesse) : '—'}>
          {righeAnno ? t('ricevute.riepilogo.annullate', { count: righeAnno.length - emesse }) : null}
        </Numero>
        <Numero
          etichetta={t('ricevute.riepilogo.senza_ricevuta')}
          valore={delMese ? formatValuta(delMese.senza_ricevuta_totale) : '—'}
          colore={senzaRicevuta > 0 ? 'text-amber-700 dark:text-amber-400' : undefined}
        >
          {delMese && (
            <>
              {t('ricevute.riepilogo.pagamenti', { count: senzaRicevuta })}
              {senzaRicevuta > 0 && (
                <>
                  {' · '}
                  <button type="button" onClick={() => setVociAperte(true)} className={linkClass}>
                    {t('ricevute.riepilogo.vedi_quali')}
                  </button>
                </>
              )}
            </>
          )}
        </Numero>
      </section>

      {/* Filtri */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-4">
        <SearchInput
          value={filtroSearch}
          onChange={setFiltroSearch}
          placeholder={t('ricevute.filtri.cerca_placeholder')}
          label={t('ricevute.filtri.cerca')}
          className="flex-[1_1_320px] max-w-[400px]"
        />

        <Tendina
          id="ricevute-filtro-anno"
          etichettaInterna={t('ricevute.filtri.anno')}
          value={String(filtroAnno)}
          onChange={(v) => scegliAnno(v === 'tutti' ? 'tutti' : Number(v))}
          opzioni={[
            { value: 'tutti', label: t('ricevute.filtri.tutti_anni') },
            ...anni.map((a) => ({ value: String(a), label: String(a) })),
          ]}
        />

        {/* Con centinaia di clienti un menu non basta: campo con suggerimenti */}
        {clienteSelezionato ? (
          <span className={`${selectBase} !pr-1 inline-flex max-w-full items-center gap-1`}>
            <span className="text-gray-600 dark:text-gray-400">{t('ricevute.filtri.cliente')}:</span>
            <span className="truncate font-medium">{formatNomeCliente(clienteSelezionato)}</span>
            <button
              type="button"
              onClick={() => setClienteSelezionato(null)}
              aria-label={t('ricevute.filtri.cliente_rimuovi')}
              className="inline-flex w-8 h-8 shrink-0 items-center justify-center rounded-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              <Icona nome="x" misura={16} />
            </button>
          </span>
        ) : (
          <div className="w-52">
            <CampoRicerca<ClienteRow>
              id="ricevute-filtro-cliente"
              label={t('ricevute.filtri.cliente')}
              etichettaNascosta
              value={clienteQuery}
              onChange={setClienteQuery}
              placeholder={t('ricevute.filtri.cliente_cerca')}
              risultati={clienteRisultati}
              chiave={(c) => String(c.id)}
              renderRisultato={(c) => (
                <>
                  {formatNomeCliente(c)}
                  {c.codice_fiscale ? <span className="text-gray-600 dark:text-gray-300"> · {c.codice_fiscale}</span> : null}
                </>
              )}
              onSeleziona={selezionaCliente}
              messaggioVuoto={clienteQuery.trim().length >= 2 ? t('ricevute.filtri.cliente_nessuno') : null}
            />
          </div>
        )}

        <Interruttore<FiltroStato>
          etichetta={t('ricevute.filtri.stato')}
          valore={filtroStato}
          onChange={setFiltroStato}
          opzioni={[
            { value: 'tutte', label: t('ricevute.filtri.stato_tutte') },
            { value: 'emessa', label: t('ricevute.filtri.stato_emesse') },
            { value: 'annullata', label: t('ricevute.filtri.stato_annullate') },
          ]}
        />

        {filtriAttivi && (
          <Button variant="ghost" onClick={azzeraFiltri}>
            {t('ricevute.azzera_filtri')}
          </Button>
        )}
      </div>

      {periodo && (
        <div className="flex items-center gap-2">
          <Badge variant="info">
            {t('ricevute.filtri.periodo', { dal: formatData(periodo.dal), al: formatData(periodo.al) })}
          </Badge>
          <Button variant="ghost" size="sm" onClick={() => setPeriodo(null)}>
            {t('ricevute.filtri.periodo_rimuovi')}
          </Button>
        </div>
      )}

      {loadError && (
        <div className={`${alertErrorClass} flex items-center justify-between gap-4`} role="alert">
          <span>{t('ricevute.errore_caricamento')}</span>
          <Button variant="secondary" size="sm" onClick={() => void loadRicevute()}>
            {t('common.riprova')}
          </Button>
        </div>
      )}

      {pdfErrore && (
        <p className={alertErrorClass} role="alert">
          {pdfErrore}
        </p>
      )}

      <Section
        title={t('ricevute.conteggio', { count: ricevuteFiltrate.length })}
        titoloGrande
        flush
        data-testid="elenco-ricevute"
        actions={
          // Con l'elenco ristretto il riepilogo in cima non basta: qui il totale di ciò che si vede
          filtriRestrittivi && ricevuteFiltrate.length > 0 ? (
            <span className="text-sm text-gray-700 dark:text-gray-200 tabular-nums">
              {t('ricevute.totale_emesse', { importo: formatValuta(sommaEmesse(ricevuteFiltrate)) })}
            </span>
          ) : undefined
        }
      >
        {contenutoElenco()}
      </Section>

      <VociDaIncassareDialog
        isOpen={vociAperte}
        variante="senza_ricevuta"
        periodo={meseCorrente}
        onClose={() => setVociAperte(false)}
        onApriCliente={(clienteId) => {
          setVociAperte(false)
          onApriCliente?.(clienteId)
        }}
      />

      {/* Annullamento (invariante 5): numero conservato, pagamento invariato */}
      <ConfirmDialog
        isOpen={annullaTarget !== null}
        onClose={chiudiAnnulla}
        onConfirm={() => void handleAnnulla()}
        title={t('ricevute.annulla_dialog.titolo')}
        message={annullaTarget ? t('ricevute.annulla_dialog.messaggio', parametriAnnullamento(annullaTarget)) : ''}
        confirmLabel={t('ricevute.annulla_dialog.conferma')}
        cancelLabel={t('ricevute.annulla_dialog.annulla')}
        variant="danger"
        isLoading={isAnnullando}
        errorMessage={annullaErrore}
      />
    </div>
  )
}

/** Numero grande del riepilogo, con etichetta sopra e nota sotto. */
function Numero({
  etichetta,
  valore,
  colore = 'text-gray-900 dark:text-gray-100',
  children,
}: {
  etichetta: string
  valore: string
  colore?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="min-w-0 text-sm text-gray-600 dark:text-gray-400">
      <p>{etichetta}</p>
      <p className={`text-3xl max-[1199px]:text-2xl font-semibold tracking-tight tabular-nums whitespace-nowrap ${colore}`}>
        {valore}
      </p>
      <p>{children}</p>
    </div>
  )
}
