import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

export interface VoceIndice {
  /** id della sezione nella pagina. */
  id: string
  etichetta: string
}

/**
 * Indice fisso delle sezioni: evidenzia quella che si sta guardando e ci porta.
 * La voce scelta con un clic resta tale finché non si scorre di nuovo a mano: le
 * ultime sezioni non possono arrivare in cima e altrimenti non si accenderebbero.
 */
export default function IndiceSezioni({ voci }: { voci: VoceIndice[] }): React.JSX.Element {
  const { t } = useTranslation()
  const [vista, setVista] = useState(voci[0]?.id)
  const [inFondo, setInFondo] = useState(false)
  const [scelta, setScelta] = useState<string | null>(null)
  const fine = useRef<HTMLSpanElement>(null)
  const ids = voci.map((v) => v.id).join(' ')

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const elenco = ids.split(' ')
    const visibili = new Set<string>()
    // Fascia alta dell'area visibile: la sezione che la occupa è quella che si sta leggendo
    const sezioni = new IntersectionObserver(
      (voci) => {
        for (const voce of voci) {
          if (voce.isIntersecting) visibili.add(voce.target.id)
          else visibili.delete(voce.target.id)
        }
        const prima = elenco.find((id) => visibili.has(id))
        if (prima) setVista(prima)
      },
      { rootMargin: '-10% 0px -70% 0px' }
    )
    for (const id of elenco) {
      const sezione = document.getElementById(id)
      if (sezione) sezioni.observe(sezione)
    }
    const fondo = new IntersectionObserver(([voce]) => setInFondo(voce.isIntersecting))
    if (fine.current) fondo.observe(fine.current)

    const libera = (): void => setScelta(null)
    const gesti = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
    for (const g of gesti) window.addEventListener(g, libera, { passive: true })
    return () => {
      sezioni.disconnect()
      fondo.disconnect()
      for (const g of gesti) window.removeEventListener(g, libera)
    }
  }, [ids])

  const ultima = voci[voci.length - 1]?.id
  // «In fondo» vale solo se si è davvero scorso: in cima vince la sezione vista
  const attiva = scelta ?? (inFondo && vista !== voci[0]?.id ? ultima : vista)

  function vai(e: React.MouseEvent, id: string): void {
    e.preventDefault()
    setScelta(id)
    const sezione = document.getElementById(id)
    sezione?.scrollIntoView?.({ block: 'start' })
    sezione?.focus({ preventScroll: true })
  }

  return (
    <>
      <nav aria-label={t('impostazioni.indice')} className="sticky top-0 flex flex-col gap-2">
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
      {/* Segnaposto in fondo alla pagina, fuori dalla griglia */}
      <span ref={fine} aria-hidden="true" className="absolute bottom-0 left-0 h-px w-px" />
    </>
  )
}
