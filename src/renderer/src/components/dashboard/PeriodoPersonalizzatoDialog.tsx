import React, { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import { inputClass, labelClass, piedeFinestraClass } from '../ui/form-classes'

interface PeriodoPersonalizzatoDialogProps {
  dal: string
  al: string
  onApplica: (dal: string, al: string) => void
  onClose: () => void
}

/** Finestra con le due date: il periodo cambia solo con «Applica». Si monta solo quando è aperta. */
export default function PeriodoPersonalizzatoDialog(props: PeriodoPersonalizzatoDialogProps): React.JSX.Element {
  const { t } = useTranslation()
  const id = useId()
  const idErrore = `${id}-errore`
  const [dal, setDal] = useState(props.dal)
  const [al, setAl] = useState(props.al)
  const [errore, setErrore] = useState<string | null>(null)

  function applica(e: React.FormEvent): void {
    e.preventDefault()
    if (!dal || !al) setErrore(t('dashboard.periodo.errore_date'))
    else if (dal > al) setErrore(t('dashboard.periodo.errore_intervallo'))
    else {
      props.onApplica(dal, al)
      props.onClose()
    }
  }

  const campi = [
    { nome: 'dal', valore: dal, imposta: setDal },
    { nome: 'al', valore: al, imposta: setAl },
  ] as const

  return (
    <Modal isOpen onClose={props.onClose} title={t('dashboard.periodo.titolo')} maxWidth="max-w-[30rem]" senzaPulsanteChiudi>
      <form onSubmit={applica} noValidate>
        <div className="grid grid-cols-2 gap-4">
          {campi.map((c) => (
            <div key={c.nome}>
              <label htmlFor={`${id}-${c.nome}`} className={labelClass}>
                {t(`dashboard.periodo.${c.nome}`)}
              </label>
              <input
                id={`${id}-${c.nome}`}
                type="date"
                value={c.valore}
                onChange={(e) => {
                  c.imposta(e.target.value)
                  setErrore(null)
                }}
                aria-invalid={errore !== null}
                aria-describedby={errore ? idErrore : undefined}
                className={inputClass}
              />
            </div>
          ))}
        </div>
        {/* Spazio sempre presente: l'errore non sposta i pulsanti */}
        <p id={idErrore} role="alert" className="mt-2 min-h-5 text-sm text-red-700 dark:text-red-400">
          {errore}
        </p>
        <div className={`${piedeFinestraClass} mt-4`}>
          <Button onClick={props.onClose}>{t('common.cancel')}</Button>
          <Button type="submit" variant="primary">
            {t('dashboard.periodo.applica')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
