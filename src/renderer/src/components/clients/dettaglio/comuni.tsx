import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatData, formatValuta } from '../../../utils/formato'
import Badge, { type BadgeVariant } from '../../ui/Badge'
import Button from '../../ui/Button'
import MenuAzioni, { type VoceMenu } from '../../ui/MenuAzioni'
import { inputClass, labelClass, linkClass, piedeFinestraClass } from '../../ui/form-classes'

/** Pezzi condivisi dalle sezioni della scheda cliente. */

export interface Date2 {
  inizio: string
  scadenza: string
}

export function variantIscrizione(stato: string): BadgeVariant {
  return stato === 'attiva' ? 'success' : stato === 'scaduta' ? 'danger' : 'neutral'
}

export function PagamentoBadge({ stato }: { stato: 'pagato' | 'da_incassare' }): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <Badge variant={stato === 'pagato' ? 'success' : 'warning'}>{t(`iscrizioni.pagamento.${stato}`)}</Badge>
  )
}

interface RigaVoceProps {
  nome: string
  /** Decorazione prima del nome (pallino del colore). */
  prima?: React.ReactNode
  dal: string
  al: string
  prezzo: number
  /** Voce dello storico: più compatta. */
  storica?: boolean
  /** Distintivo e menu in fondo alla riga. */
  children: React.ReactNode
}

/** Iscrizione o abbonamento: nome e periodo a sinistra, importo, distintivo e azioni a destra. */
export function RigaVoce({ nome, prima, dal, al, prezzo, storica = false, children }: RigaVoceProps): React.JSX.Element {
  const grandezza = storica ? 'text-sm' : 'text-base'
  return (
    <div className={`flex items-center gap-4 ${storica ? 'min-h-10' : 'min-h-12'}`}>
      <div className="flex-1 min-w-0">
        <p className={`flex items-center gap-2 font-semibold text-gray-900 dark:text-gray-100 ${grandezza}`}>
          {prima}
          <span className="min-w-0 [overflow-wrap:anywhere]">{nome}</span>
        </p>
        <p className="text-sm tabular-nums text-gray-600 dark:text-gray-400">
          {formatData(dal)} – {formatData(al)}
        </p>
      </div>
      <span className={`tabular-nums whitespace-nowrap text-gray-900 dark:text-gray-100 ${grandezza} ${storica ? '' : 'font-semibold'}`}>
        {formatValuta(prezzo)}
      </span>
      {children}
    </div>
  )
}

interface RigaStoricoProps {
  nome: string
  prima?: React.ReactNode
  voce: { data_inizio: string; data_scadenza: string; prezzo: number; stato_pagamento: 'pagato' | 'da_incassare' }
  /** Stato già tradotto («Scaduto», «Invalidata»). */
  stato: string
  /** Una voce invalidata non è più dovuta: niente pagamento né azioni. */
  invalidata: boolean
  /** Assenti per un cliente anonimizzato. */
  azioni?: VoceMenu[]
}

/** Voce dello storico: stato, pagamento e menu per segnarla pagata anche dopo la scadenza. */
export function RigaStorico({ nome, prima, voce, stato, invalidata, azioni }: RigaStoricoProps): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <li className="px-6 py-2">
      <RigaVoce
        storica
        nome={nome}
        prima={prima}
        dal={voce.data_inizio}
        al={voce.data_scadenza}
        prezzo={voce.prezzo}
      >
        <Badge variant="neutral">{stato}</Badge>
        {!invalidata && <PagamentoBadge stato={voce.stato_pagamento} />}
        {!invalidata && azioni && (
          <MenuAzioni
            etichetta={t('common.azioni_per_dal', { nome, data: formatData(voce.data_inizio) })}
            data-testid="btn-azioni-storico"
            voci={azioni}
          />
        )}
      </RigaVoce>
    </li>
  )
}

/** «Mostra storico (n)», con le voci sotto il collegamento solo quando è aperto. */
export function Storico({ conteggio, children }: { conteggio: number; children: React.ReactNode }): React.JSX.Element | null {
  const { t } = useTranslation()
  const [aperto, setAperto] = useState(false)
  if (conteggio === 0) return null
  return (
    <div className="border-t border-gray-100 dark:border-gray-800">
      {aperto && (
        <ul className="divide-y divide-gray-100 dark:divide-gray-800 border-b border-gray-100 dark:border-gray-800">
          {children}
        </ul>
      )}
      <div className="px-6 py-1">
        <button
          type="button"
          onClick={() => setAperto((v) => !v)}
          aria-expanded={aperto}
          className={`${linkClass} min-h-10 text-sm`}
        >
          {aperto ? t('iscrizioni.nascondi_storico') : t('iscrizioni.mostra_storico')} ({conteggio})
        </button>
      </div>
    </div>
  )
}

interface CampiDateProps {
  /** Prefisso degli id dei campi. */
  id: string
  etichettaInizio: string
  etichettaScadenza: string
  valore: Date2
  onChange: (date: Date2) => void
  salvataggio: boolean
  onAnnulla: () => void
  onSalva: () => void
  /** In una finestra i pulsanti fanno da fondo (linea e 16 px). */
  inFinestra?: boolean
}

/** «Modifica date»: inizio e scadenza, Annulla e Salva. */
export function CampiDate({
  id,
  etichettaInizio,
  etichettaScadenza,
  valore,
  onChange,
  salvataggio,
  onAnnulla,
  onSalva,
  inFinestra = false,
}: CampiDateProps): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${id}-data-inizio`} className={labelClass}>
            {etichettaInizio}
          </label>
          <input
            id={`${id}-data-inizio`}
            type="date"
            value={valore.inizio}
            onChange={(e) => onChange({ ...valore, inizio: e.target.value })}
            disabled={salvataggio}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={`${id}-data-scadenza`} className={labelClass}>
            {etichettaScadenza}
          </label>
          <input
            id={`${id}-data-scadenza`}
            type="date"
            value={valore.scadenza}
            onChange={(e) => onChange({ ...valore, scadenza: e.target.value })}
            disabled={salvataggio}
            className={inputClass}
          />
        </div>
      </div>
      <div className={inFinestra ? piedeFinestraClass : 'flex justify-end gap-2'}>
        <Button onClick={onAnnulla} disabled={salvataggio}>
          {t('common.cancel')}
        </Button>
        <Button variant="primary" onClick={onSalva} disabled={salvataggio}>
          {salvataggio ? t('common.loading') : t('common.save')}
        </Button>
      </div>
    </div>
  )
}
