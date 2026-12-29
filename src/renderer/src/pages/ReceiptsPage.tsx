import React, { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ClienteRow, RicevutaRow } from '../../../types/shared'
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
import { inputClass, labelClass, theadClass, thClass, selectBase, alertErrorClass } from '../components/ui/form-classes'

/** Periodo di emissione da mostrare (arriva dalla dashboard, "Vedi le ricevute"). */
export interface ReceiptsFilter {
  dal: string
  al: string
}

interface ReceiptsPageProps {
  initialFilter?: ReceiptsFilter
}

type FiltroAnno = number | 'tutti'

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

export default function ReceiptsPage({ initialFilter }: ReceiptsPageProps = {}): React.JSX.Element {
  const { t } = useTranslation()
  const annoCorrente = new Date().getFullYear()

  const [ricevute, setRicevute] = useState<RicevutaRow[] | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  // Filtri
  const [anni, setAnni] = useState<number[]>([annoCorrente])
  const [filtroAnno, setFiltroAnno] = useState<FiltroAnno>(initialFilter ? 'tutti' : annoCorrente)
  const [filtroStato, setFiltroStato] = useState<'' | 'emessa' | 'annullata'>('')
  const [filtroSearch, setFiltroSearch] = useState('')
  const [periodo, setPeriodo] = useState<ReceiptsFilter | null>(initialFilter ?? null)
  const [clienteSelezionato, setClienteSelezionato] = useState<ClienteRow | null>(null)
  const [clienteQuery, setClienteQuery] = useState('')
  const [clienteRisultati, setClienteRisultati] = useState<ClienteRow[]>([])

  // Annullamento
  const [annullaTarget, setAnnullaTarget] = useState<RicevutaRow | null>(null)
  const [isAnnullando, setIsAnnullando] = useState(false)
  const [annullaErrore, setAnnullaErrore] = useState<string | null>(null)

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
        setFiltroAnno((prev) => (prev !== 'tutti' && !list.includes(prev) ? list[0] : prev))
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

  const loadRicevute = useCallback(async (): Promise<void> => {
    setIsLoading(true)
    setLoadError(false)
    try {
      const data = await window.api.ricevute.list({
        anno: filtroAnno === 'tutti' ? undefined : filtroAnno,
        stato: filtroStato || undefined,
        clienteId: clienteSelezionato?.id,
      })
      setRicevute(data)
    } catch {
      setLoadError(true)
    } finally {
      setIsLoading(false)
    }
  }, [filtroAnno, filtroStato, clienteSelezionato])

  useEffect(() => {
    void loadRicevute()
  }, [loadRicevute])

  const ricevuteFiltrate = (ricevute ?? []).filter(
    (r) =>
      corrispondeRicerca(r, filtroSearch) &&
      (!periodo || (r.data_emissione >= periodo.dal && r.data_emissione <= periodo.al)),
  )
  const totaleEmesse = ricevuteFiltrate
    .filter((r) => r.stato === 'emessa')
    .reduce((acc, r) => acc + r.totale, 0)

  // Filtri che restringono l'elenco oltre l'anno: decidono quale stato vuoto mostrare
  const filtriRestrittivi =
    filtroStato !== '' || filtroSearch.trim() !== '' || periodo !== null || clienteSelezionato !== null
  const filtriAttivi = filtriRestrittivi || filtroAnno !== (anni[0] ?? annoCorrente)

  function azzeraFiltri(): void {
    setFiltroAnno(anni[0] ?? annoCorrente)
    setFiltroStato('')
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
      // Si ricarica: con il filtro "Emesse" la ricevuta appena annullata deve sparire
      await loadRicevute()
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
    if (ricevute === null) {
      return loadError ? null : <Spinner className="justify-center py-16" size="md" />
    }
    if (ricevuteFiltrate.length === 0) {
      return (
        <div className="px-5 py-12 text-center space-y-2" data-testid="ricevute-vuoto">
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
      <div className={`overflow-x-auto transition-opacity ${isLoading ? 'opacity-60' : ''}`} aria-busy={isLoading}>
        <table className="w-full min-w-[760px] text-sm">
          <caption className="sr-only">{t('common.tabella_ricevute')}</caption>
          <thead className={theadClass}>
            <tr>
              <th scope="col" className={`${thClass} pl-5`}>{t('ricevute.colonne.numero')}</th>
              <th scope="col" className={thClass}>{t('ricevute.colonne.data')}</th>
              <th scope="col" className={thClass}>{t('ricevute.colonne.cliente')}</th>
              <th scope="col" className={`${thClass} text-right`}>{t('ricevute.colonne.importo')}</th>
              <th scope="col" className={thClass}>{t('ricevute.colonne.metodo')}</th>
              <th scope="col" className={thClass}>{t('ricevute.colonne.stato')}</th>
              <th scope="col" className={`${thClass} pr-5 text-right`}>
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {ricevuteFiltrate.map((r) => {
              const annullata = r.stato === 'annullata'
              const numero = numeroRicevuta(r)
              return (
                <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                  <td className="pl-5 pr-4 py-3 tabular-nums font-medium text-gray-900 dark:text-gray-100">{numero}</td>
                  <td className="px-4 py-3 tabular-nums text-gray-700 dark:text-gray-200">{formatData(r.data_emissione)}</td>
                  <td className="px-4 py-3 text-gray-900 dark:text-gray-100">{formatNomeCliente({ nome: r.intestatario_nome, cognome: r.intestatario_cognome })}</td>
                  <td
                    className={[
                      'px-4 py-3 text-right tabular-nums font-medium whitespace-nowrap',
                      annullata ? 'line-through text-gray-500 dark:text-gray-400' : 'text-gray-900 dark:text-gray-100',
                    ].join(' ')}
                  >
                    {formatValuta(r.totale)}
                  </td>
                  <td className="px-4 py-3 text-gray-700 dark:text-gray-200">
                    {t(`iscrizioni.metodo.${r.metodo_pagamento}`, { defaultValue: r.metodo_pagamento })}
                  </td>
                  <td className="px-4 py-3">
                    {annullata ? (
                      <Badge variant="danger">
                        {r.data_annullamento
                          ? t('ricevute.stato.annullata_il', { data: formatData(r.data_annullamento.slice(0, 10)) })
                          : t('ricevute.stato.annullata')}
                      </Badge>
                    ) : (
                      <Badge variant="neutral">{t('ricevute.stato.emessa')}</Badge>
                    )}
                  </td>
                  <td className="pl-4 pr-5 py-2 text-right">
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

  return (
    <div className="space-y-6">
      {/* Filtri */}
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label htmlFor="ricevute-filtro-anno" className={labelClass}>
            {t('ricevute.filtri.anno')}
          </label>
          <select
            id="ricevute-filtro-anno"
            value={String(filtroAnno)}
            onChange={(e) => setFiltroAnno(e.target.value === 'tutti' ? 'tutti' : Number(e.target.value))}
            className={selectBase}
          >
            <option value="tutti">{t('ricevute.filtri.tutti_anni')}</option>
            {anni.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="ricevute-filtro-stato" className={labelClass}>
            {t('ricevute.filtri.stato')}
          </label>
          <select
            id="ricevute-filtro-stato"
            value={filtroStato}
            onChange={(e) => setFiltroStato(e.target.value as '' | 'emessa' | 'annullata')}
            className={selectBase}
          >
            <option value="">{t('ricevute.filtri.stato_tutte')}</option>
            <option value="emessa">{t('ricevute.filtri.stato_emesse')}</option>
            <option value="annullata">{t('ricevute.filtri.stato_annullate')}</option>
          </select>
        </div>

        <div className="w-60">
          {clienteSelezionato ? (
            <>
              <span className={labelClass}>{t('ricevute.filtri.cliente')}</span>
              <div className="flex items-center justify-between gap-2 pl-3 pr-1 py-1 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100">
                <span className="truncate">{formatNomeCliente(clienteSelezionato)}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setClienteSelezionato(null)}
                  aria-label={t('ricevute.filtri.cliente_rimuovi')}
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </Button>
              </div>
            </>
          ) : (
            <CampoRicerca<ClienteRow>
              id="ricevute-filtro-cliente"
              label={t('ricevute.filtri.cliente')}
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
          )}
        </div>

        <div className="flex-1 min-w-[220px]">
          <label htmlFor="ricevute-search" className={labelClass}>
            {t('ricevute.filtri.cerca')}
          </label>
          <input
            id="ricevute-search"
            type="search"
            value={filtroSearch}
            onChange={(e) => setFiltroSearch(e.target.value)}
            placeholder={t('ricevute.filtri.cerca_placeholder')}
            className={inputClass}
          />
        </div>

        {filtriAttivi && (
          <Button variant="ghost" onClick={azzeraFiltri}>
            {t('ricevute.azzera_filtri')}
          </Button>
        )}
      </div>

      {periodo && (
        <div className="flex items-center gap-2">
          <Badge variant="info" className="text-sm">
            {t('ricevute.filtri.periodo', { dal: formatData(periodo.dal), al: formatData(periodo.al) })}
          </Badge>
          <Button variant="ghost" size="sm" onClick={() => setPeriodo(null)}>
            {t('ricevute.filtri.periodo_rimuovi')}
          </Button>
        </div>
      )}

      {loadError && (
        <div className={`${alertErrorClass} flex items-center justify-between gap-3`} role="alert">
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
        flush
        data-testid="elenco-ricevute"
        actions={
          ricevuteFiltrate.length > 0 ? (
            <span className="text-sm text-gray-700 dark:text-gray-200 tabular-nums">
              {t('ricevute.totale_emesse', { importo: formatValuta(totaleEmesse) })}
            </span>
          ) : undefined
        }
      >
        {contenutoElenco()}
      </Section>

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
