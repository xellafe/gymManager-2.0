import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { sezioneAttiva } from './indice'

export interface VoceIndice {
  /** id della sezione nella pagina. */
  id: string
  etichetta: string
}

/** Tasti che, se la pagina può muoversi, la scorrono. */
const TASTI_SCORRIMENTO = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']
/** Entro quanto da rotella, dito o tasto uno scorrimento è ancora opera dell'utente. */
const DURATA_GESTO_MS = 500

function contenitoreScorrevole(nodo: HTMLElement): HTMLElement {
  for (let e = nodo.parentElement; e; e = e.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(e).overflowY)) return e
  }
  return document.documentElement
}

/**
 * Indice fisso delle sezioni: evidenzia quella che si sta guardando e ci porta.
 * La voce scelta con un clic resta tale finché l'utente non scorre di nuovo: premere
 * tasti o pulsanti dentro una sezione non la spegne.
 */
export default function IndiceSezioni({ voci }: { voci: VoceIndice[] }): React.JSX.Element {
  const { t } = useTranslation()
  const [vista, setVista] = useState(voci[0]?.id)
  const [scelta, setScelta] = useState<string | null>(null)
  const indice = useRef<HTMLElement>(null)
  /** Fino a quando uno scorrimento va attribuito all'utente (ms). */
  const gestoFino = useRef(0)
  const ids = voci.map((v) => v.id).join(' ')

  useEffect(() => {
    if (!indice.current) return
    const area = contenitoreScorrevole(indice.current)
    const elenco = ids.split(' ')

    function aggiorna(): void {
      const origine = area.getBoundingClientRect().top - area.scrollTop
      const cime = elenco.map((id) => {
        const sezione = document.getElementById(id)
        return sezione ? sezione.getBoundingClientRect().top - origine : Infinity
      })
      setVista(elenco[sezioneAttiva(cime, area.scrollTop, area.clientHeight, area.scrollHeight)])
    }
    function scorre(): void {
      if (Date.now() < gestoFino.current) setScelta(null)
      aggiorna()
    }
    const gesto = (): void => {
      gestoFino.current = Date.now() + DURATA_GESTO_MS
    }
    const tasto = (e: KeyboardEvent): void => {
      if (TASTI_SCORRIMENTO.includes(e.key)) gesto()
    }
    // Barra di scorrimento: il trascinamento dura finché il pulsante resta premuto
    const premuto = (e: PointerEvent): void => {
      const bordo = area.getBoundingClientRect().left + area.clientWidth
      if (e.target === area && e.clientX >= bordo) gestoFino.current = Infinity
    }
    const rilasciato = (): void => {
      if (gestoFino.current === Infinity) gesto()
    }

    aggiorna()
    area.addEventListener('scroll', scorre, { passive: true })
    area.addEventListener('wheel', gesto, { passive: true })
    area.addEventListener('touchmove', gesto, { passive: true })
    area.addEventListener('pointerdown', premuto)
    window.addEventListener('pointerup', rilasciato)
    window.addEventListener('keydown', tasto)
    window.addEventListener('resize', aggiorna)
    return () => {
      area.removeEventListener('scroll', scorre)
      area.removeEventListener('wheel', gesto)
      area.removeEventListener('touchmove', gesto)
      area.removeEventListener('pointerdown', premuto)
      window.removeEventListener('pointerup', rilasciato)
      window.removeEventListener('keydown', tasto)
      window.removeEventListener('resize', aggiorna)
    }
  }, [ids])

  const attiva = scelta ?? vista

  function vai(e: React.MouseEvent, id: string): void {
    e.preventDefault()
    // Lo scorrimento che segue è del clic, non di un gesto di poco prima
    gestoFino.current = 0
    setScelta(id)
    const sezione = document.getElementById(id)
    sezione?.scrollIntoView?.({ block: 'start' })
    sezione?.focus({ preventScroll: true })
  }

  return (
    <nav
      ref={indice}
      aria-label={t('impostazioni.indice')}
      className="sticky top-0 flex flex-col gap-2"
    >
      {voci.map((v) => (
        <a
          key={v.id}
          href={`#${v.id}`}
          onClick={(e) => vai(e, v.id)}
          aria-current={attiva === v.id ? 'true' : undefined}
          className={[
            'flex min-h-10 items-center rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
            attiva === v.id
              ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100'
          ].join(' ')}
        >
          {v.etichetta}
        </a>
      ))}
    </nav>
  )
}
