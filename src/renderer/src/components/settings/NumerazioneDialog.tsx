import React, { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import type { NumerazioneAnno } from '../../../../types/shared'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import Badge from '../ui/Badge'
import Icona from '../ui/Icona'
import {
  inputClass,
  piedeFinestraClass,
  tdClass,
  tdCentroClass,
  thClass,
  thCentroClass
} from '../ui/form-classes'
import { primoAnnoLibero, prossimaRicevuta, validaNuovoAnno, validaUltimo } from './numerazione'

interface Riga {
  anno: number
  testo: string
  emesso: number
}

interface Errore {
  messaggio: string
  /** Riga da segnare come errata. */
  anno?: number
  /** Campo di «Aggiungi un anno» da segnare come errato. */
  campo?: 'anno' | 'numero'
}

interface Props {
  /** Numerazione letta all'apertura. */
  voci: NumerazioneAnno[]
  annoCorrente: number
  onClose: () => void
  onSalvato: (voci: NumerazioneAnno[]) => void
}

const campoErratoClass =
  'aria-[invalid=true]:border-red-700 dark:aria-[invalid=true]:border-red-400'

/** Porta sul campo da correggere (e, se serve, lo fa scorrere in vista). */
function vaiAlCampo(id: string): void {
  document.getElementById(id)?.focus()
}

/** Finestra «Numerazione delle ricevute»: ultimo numero raggiunto anno per anno. */
export default function NumerazioneDialog({
  voci,
  annoCorrente,
  onClose,
  onSalvato
}: Props): React.JSX.Element {
  const { t } = useTranslation()
  const aggiungiRef = useRef<HTMLButtonElement>(null)
  const [iniziali] = useState<Riga[]>(() => {
    const righe = voci.map((v) => ({
      anno: v.anno,
      testo: String(v.ultimo_numero),
      emesso: v.ultimo_emesso
    }))
    // L'anno in corso c'è sempre, anche se l'elenco è stato letto l'anno scorso
    if (!righe.some((r) => r.anno === annoCorrente)) {
      righe.push({ anno: annoCorrente, testo: '0', emesso: 0 })
    }
    return righe.sort((a, b) => b.anno - a.anno)
  })
  const [righe, setRighe] = useState(iniziali)
  const proposta = String(
    primoAnnoLibero(
      righe.map((r) => r.anno),
      annoCorrente
    )
  )
  // null: il campo segue l'anno proposto
  const [annoScritto, setAnnoScritto] = useState<string | null>(null)
  const [iniziale, setIniziale] = useState('')
  const [errore, setErrore] = useState<Errore | null>(null)
  const [salvando, setSalvando] = useState(false)

  const nuovoAnno = annoScritto ?? proposta
  const compilato =
    iniziale.trim() !== '' || (nuovoAnno.trim() !== '' && nuovoAnno.trim() !== proposta)
  const modificato =
    compilato ||
    righe.length !== iniziali.length ||
    righe.some((r) => iniziali.find((i) => i.anno === r.anno)?.testo !== r.testo)

  function messaggioSottoUltima(anno: number, numero: number): Errore {
    return { messaggio: t('numerazione.errore_sotto_ultima', { anno, numero }), anno }
  }

  /** Le righe con l'anno compilato in basso; altrimenti mostra il motivo e dice quale campo. */
  function conNuovoAnno(): Riga[] | { campo: 'anno' | 'numero' } {
    const esito = validaNuovoAnno(
      nuovoAnno,
      iniziale,
      righe.map((r) => r.anno)
    )
    if ('errore' in esito) {
      const campo = esito.errore === 'numero' ? 'numero' : 'anno'
      setErrore({
        messaggio: t(`numerazione.errore_nuovo_${esito.errore}`, { anno: nuovoAnno.trim() }),
        campo
      })
      return { campo }
    }
    const { anno, ultimo_numero } = esito.voce
    return [...righe, { anno, testo: String(ultimo_numero), emesso: 0 }].sort(
      (a, b) => b.anno - a.anno
    )
  }

  function accetta(nuove: Riga[]): void {
    setRighe(nuove)
    setAnnoScritto(null)
    setIniziale('')
    setErrore(null)
  }

  function aggiungi(): void {
    const nuove = conNuovoAnno()
    if (Array.isArray(nuove)) accetta(nuove)
  }

  async function salva(): Promise<void> {
    let elenco = righe
    if (compilato) {
      const nuove = conNuovoAnno()
      if (!Array.isArray(nuove)) {
        vaiAlCampo(`numerazione-nuovo-${nuove.campo}`)
        return
      }
      elenco = nuove
      accetta(nuove)
    }
    const daSalvare: { anno: number; ultimo_numero: number }[] = []
    for (const r of elenco) {
      const esito = validaUltimo(r.testo, r.emesso)
      if ('errore' in esito) {
        setErrore(
          esito.errore === 'sotto_ultima'
            ? messaggioSottoUltima(r.anno, r.emesso)
            : { messaggio: t('numerazione.errore_numero', { anno: r.anno }), anno: r.anno }
        )
        vaiAlCampo(`numerazione-ultimo-${r.anno}`)
        return
      }
      daSalvare.push({ anno: r.anno, ultimo_numero: esito.valore })
    }
    setErrore(null)
    setSalvando(true)
    try {
      onSalvato(await window.api.ricevute.salvaNumerazione(daSalvare))
    } catch (err) {
      // Nel frattempo può essere stata emessa (o sincronizzata) una ricevuta
      const sotto = /NUMERAZIONE_SOTTO_ULTIMA_EMESSA:(\d+):(\d+)/.exec(String(err))
      if (sotto) {
        const [anno, numero] = [Number(sotto[1]), Number(sotto[2])]
        setRighe((prima) => prima.map((r) => (r.anno === anno ? { ...r, emesso: numero } : r)))
        setErrore(messaggioSottoUltima(anno, numero))
        vaiAlCampo(`numerazione-ultimo-${anno}`)
      } else {
        setErrore({ messaggio: t('numerazione.errore_salvataggio') })
      }
      setSalvando(false)
    }
  }

  function invioAggiunge(e: React.KeyboardEvent): void {
    if (e.key !== 'Enter') return
    e.preventDefault()
    aggiungi()
  }

  // Sul body e con il submit fermato: la pagina Impostazioni è essa stessa una <form>
  return createPortal(
    <div
      onSubmit={(e) => {
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      <Modal
        isOpen
        onClose={onClose}
        title={t('numerazione.titolo')}
        maxWidth="max-w-[640px]"
        isDirty={modificato}
        senzaPulsanteChiudi
      >
        <form
          noValidate
          data-testid="dialog-numerazione"
          onSubmit={() => {
            void salva()
          }}
        >
          <p className="-mt-2 text-sm text-gray-700 dark:text-gray-300">{t('numerazione.intro')}</p>

          <div className="-mx-6 mt-4 max-h-[328px] overflow-y-auto border-b border-gray-200 dark:border-gray-700">
            <table className="w-full table-fixed">
              <caption className="sr-only">{t('numerazione.didascalia')}</caption>
              <thead className="sticky top-0 z-10">
                <tr>
                  <th scope="col" className={`${thClass} w-[38%]`}>
                    {t('numerazione.col_anno')}
                  </th>
                  <th scope="col" className={`${thCentroClass} w-[26%]`}>
                    {t('numerazione.col_ultimo')}
                  </th>
                  <th scope="col" className={`${thCentroClass} w-[26%]`}>
                    {t('numerazione.col_prossima')}
                  </th>
                  <th scope="col" className={thClass}>
                    <span className="sr-only">{t('numerazione.col_togli')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {righe.map((r) => {
                  const esito = validaUltimo(r.testo, r.emesso)
                  const rimovibile = r.emesso === 0 && r.anno !== annoCorrente
                  return (
                    <tr key={r.anno} data-testid={`numerazione-anno-${r.anno}`}>
                      <td className={`${tdClass} whitespace-nowrap`}>
                        <span className="font-semibold tabular-nums">{r.anno}</span>
                        {r.anno === annoCorrente && (
                          <Badge variant="info" className="ml-2">
                            {t('numerazione.in_corso')}
                          </Badge>
                        )}
                        {r.anno > annoCorrente && (
                          <Badge variant="neutral" className="ml-2">
                            {t('numerazione.futuro')}
                          </Badge>
                        )}
                      </td>
                      <td className={tdCentroClass}>
                        <input
                          id={`numerazione-ultimo-${r.anno}`}
                          type="text"
                          inputMode="numeric"
                          aria-label={t('numerazione.ultimo_di', { anno: r.anno })}
                          aria-invalid={errore?.anno === r.anno}
                          aria-describedby="numerazione-errore"
                          value={r.testo}
                          onChange={(e) => {
                            const testo = e.target.value
                            setRighe((prima) =>
                              prima.map((x) => (x.anno === r.anno ? { ...x, testo } : x))
                            )
                            setErrore(null)
                          }}
                          className={`${inputClass} mx-auto max-w-28 text-center tabular-nums ${campoErratoClass}`}
                        />
                      </td>
                      <td
                        className={`${tdCentroClass} whitespace-nowrap tabular-nums`}
                        data-testid="numerazione-prossima"
                      >
                        {'valore' in esito ? prossimaRicevuta(r.anno, esito.valore) : '—'}
                      </td>
                      <td className={`${tdClass} !px-2`}>
                        {rimovibile && (
                          <button
                            type="button"
                            aria-label={t('numerazione.togli', { anno: r.anno })}
                            onClick={() => {
                              // Il cestino sta per sparire: il focus passa ad «Aggiungi»
                              aggiungiRef.current?.focus({ preventScroll: true })
                              setRighe((prima) => prima.filter((x) => x.anno !== r.anno))
                              setErrore(null)
                            }}
                            className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                          >
                            <Icona nome="trash" />
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <h3 className="mt-6 mb-2 text-base font-semibold text-gray-900 dark:text-gray-100">
            {t('numerazione.aggiungi_titolo')}
          </h3>
          <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-4">
            <div>
              <label
                htmlFor="numerazione-nuovo-anno"
                className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                {t('numerazione.col_anno')}
              </label>
              <input
                id="numerazione-nuovo-anno"
                aria-invalid={errore?.campo === 'anno'}
                aria-describedby={errore?.campo === 'anno' ? 'numerazione-errore' : undefined}
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={nuovoAnno}
                onChange={(e) => {
                  setAnnoScritto(e.target.value)
                  setErrore(null)
                }}
                onKeyDown={invioAggiunge}
                className={`${inputClass} ${campoErratoClass}`}
              />
            </div>
            <div>
              <label
                htmlFor="numerazione-nuovo-numero"
                className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                {t('numerazione.numero_iniziale')}
              </label>
              <input
                id="numerazione-nuovo-numero"
                aria-invalid={errore?.campo === 'numero'}
                aria-describedby={errore?.campo === 'numero' ? 'numerazione-errore' : undefined}
                type="text"
                inputMode="numeric"
                value={iniziale}
                onChange={(e) => {
                  setIniziale(e.target.value)
                  setErrore(null)
                }}
                onKeyDown={invioAggiunge}
                className={`${inputClass} ${campoErratoClass}`}
              />
            </div>
            <Button ref={aggiungiRef} data-testid="btn-numerazione-aggiungi" onClick={aggiungi}>
              <Icona nome="plus" />
              {t('numerazione.aggiungi')}
            </Button>
          </div>
          <p
            id="numerazione-errore"
            role="alert"
            className="mt-2 mb-4 min-h-5 text-sm text-red-700 dark:text-red-400"
          >
            {errore?.messaggio}
          </p>

          <div className={piedeFinestraClass}>
            <Button data-testid="btn-numerazione-annulla" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              data-testid="btn-numerazione-salva"
              disabled={salvando}
            >
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>,
    document.body
  )
}
